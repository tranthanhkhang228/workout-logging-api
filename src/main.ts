import 'reflect-metadata';
import { Bootstrap } from '~/core/bootstraps/bootstrap';
import { env } from './config/env.config';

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
    const docsPath = `/${env.APP.API_PREFIX}/docs`;

    console.log(
      `App started successfully at port ${env.APP.PORT}. Documents at ${docsPath}`
    );
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
