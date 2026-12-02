import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { loadEnvironment, readHttpPort } from './config';
import { configureApp } from './configure-app';

async function bootstrap(): Promise<void> {
  loadEnvironment();
  const port = readHttpPort();
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  try {
    app.enableShutdownHooks();
    configureApp(app);
    await app.listen(port);
  } catch (error) {
    await app.close();
    throw error;
  }
}

void bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
