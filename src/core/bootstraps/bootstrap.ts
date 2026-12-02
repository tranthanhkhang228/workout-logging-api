import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { useContainer } from 'class-validator';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { json, raw, urlencoded } from 'express';
import helmet from 'helmet';
import { AppModule } from '~/app.module';
import { env } from '~/config/env.config';
import { getCorsConfig } from '~/config/security.config';
import { trimDataConfig } from '~/config/trim-data.config';
import { validateConfig } from '~/config/validate.config';
import { SwaggerHelper } from '~/libs/swagger-helper';
import { APP_REQUEST_JSON_LIMIT } from '~/core/constants/app.constant';
import { requestLoggingMiddleware } from '~/core/middleware/request-logging.middleware';

declare const module: {
  hot?: { accept(): void; dispose(callback: () => void): void };
};

export class Bootstrap {
  private app!: NestExpressApplication;

  async initApp(): Promise<void> {
    this.initTimezone();

    this.app = await NestFactory.create<NestExpressApplication>(AppModule, {
      logger: new ConsoleLogger({ json: true })
    });
    this.app.use(requestLoggingMiddleware);
    this.app.use(
      helmet({
        contentSecurityPolicy: false,
        crossOriginEmbedderPolicy: false
      })
    );
    this.app.getHttpAdapter().getInstance().disable('x-powered-by');
    this.app.enableCors(getCorsConfig());
    this.app.use(
      `/${env.APP.API_PREFIX}/stripe/webhooks`,
      raw({ type: 'application/json', limit: APP_REQUEST_JSON_LIMIT })
    );
    this.app.use(json({ limit: APP_REQUEST_JSON_LIMIT }));
    this.app.use(
      urlencoded({
        extended: false,
        limit: APP_REQUEST_JSON_LIMIT
      })
    );
    useContainer(this.app.select(AppModule), { fallbackOnErrors: true });
  }

  initTimezone(): void {
    dayjs.extend(utc);
    dayjs.extend(timezone);
  }

  initPipes(): void {
    this.app.useGlobalPipes(trimDataConfig);
    this.app.useGlobalPipes(validateConfig);
  }

  buildSwagger(): void {
    this.app.setGlobalPrefix(env.APP.API_PREFIX);

    new SwaggerHelper({
      app: this.app,
      appEnv: env.NODE_ENV,
      appPrefix: env.APP.API_PREFIX,
      title: 'Workout Logging API',
      description: 'Workout Logging API documentation',
      version: '1.0.0',
      disablePrivateDocument: env.NODE_ENV === 'production'
    }).buildDocuments();
  }

  async start(): Promise<void> {
    await this.app.listen(env.APP.PORT);
  }

  enableHotReload(): void {
    if (module?.hot) {
      module.hot.accept();
      module.hot.dispose(() => {
        void this.app.close();
      });
    }
  }
}
