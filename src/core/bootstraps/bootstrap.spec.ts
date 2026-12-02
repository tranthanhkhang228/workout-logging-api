import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { env } from '~/config/env.config';
import { requestLoggingMiddleware } from '~/core/middleware/request-logging.middleware';
import { Bootstrap } from './bootstrap';

describe('Bootstrap', () => {
  afterEach(() => jest.restoreAllMocks());

  it('starts the configured HTTP port and initializes the Express app', async () => {
    const listen = jest.fn().mockResolvedValue(undefined);
    const disable = jest.fn();
    const use = jest.fn();
    const app = {
      listen,
      use,
      getHttpAdapter: () => ({ getInstance: () => ({ disable }) }),
      enableCors: jest.fn(),
      select: jest.fn()
    } as unknown as NestExpressApplication;
    const create = jest.spyOn(NestFactory, 'create').mockResolvedValue(app);

    const bootstrap = new Bootstrap();
    await bootstrap.initApp();
    await bootstrap.start();
    bootstrap.enableHotReload();

    expect(create.mock.calls[0][1]).toHaveProperty(
      'logger',
      expect.any(ConsoleLogger)
    );
    expect(use).toHaveBeenNthCalledWith(1, requestLoggingMiddleware);
    expect(disable).toHaveBeenCalledWith('x-powered-by');
    expect(listen).toHaveBeenCalledWith(env.APP.PORT);
  });
});
