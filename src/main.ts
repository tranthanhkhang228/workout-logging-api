import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { Bootstrap } from '~/core/bootstraps/bootstrap';
import { env } from './config/env.config';

const logger = new Logger('Bootstrap');

const startApp = async (): Promise<void> => {
  const bootstrap = new Bootstrap();
  await bootstrap.initApp();
  bootstrap.initPipes();
  bootstrap.buildSwagger();
  await bootstrap.start();
  bootstrap.enableHotReload();
};

void startApp()
  .then(() => {
    logger.log({
      event: 'application_started',
      port: env.APP.PORT,
      docsPath: `/${env.APP.API_PREFIX}/docs`
    });
  })
  .catch((error: unknown) => {
    const failure = error instanceof Error ? error : new Error(String(error));
    logger.error(
      { event: 'application_start_failed', error: failure.message },
      failure.stack
    );
    process.exitCode = 1;
  });
