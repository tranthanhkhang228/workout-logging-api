import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { env } from '~/config/env.config';
import { Bootstrap } from './bootstrap';

describe('Bootstrap', () => {
  afterEach(() => jest.restoreAllMocks());

  it('starts the configured HTTP port and initializes the Express app', async () => {
    const listen = jest.fn().mockResolvedValue(undefined);
    const disable = jest.fn();
    const app = {
      listen,
      use: jest.fn(),
      getHttpAdapter: () => ({ getInstance: () => ({ disable }) }),
      enableCors: jest.fn(),
      select: jest.fn()
    } as unknown as NestExpressApplication;
    jest.spyOn(NestFactory, 'create').mockResolvedValue(app);

    const bootstrap = new Bootstrap();
    await bootstrap.initApp();
    await bootstrap.start();
    bootstrap.enableHotReload();

    expect(disable).toHaveBeenCalledWith('x-powered-by');
    expect(listen).toHaveBeenCalledWith(env.APP.PORT);
  });
});
