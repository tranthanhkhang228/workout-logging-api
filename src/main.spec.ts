import { setImmediate } from 'node:timers/promises';

jest.mock('~/core/bootstraps/bootstrap', () => ({
  Bootstrap: jest.fn().mockImplementation(() => ({
    initApp: jest.fn().mockResolvedValue(undefined),
    initPipes: jest.fn(),
    buildSwagger: jest.fn(),
    start: jest.fn().mockResolvedValue(undefined),
    enableHotReload: jest.fn()
  }))
}));

type Startup = {
  initApp: jest.Mock<Promise<void>, []>;
  initPipes: jest.Mock;
  buildSwagger: jest.Mock;
  start: jest.Mock<Promise<void>, []>;
  enableHotReload: jest.Mock;
};

describe('application entry point', () => {
  const initialExitCode = process.exitCode;

  beforeEach(() => jest.resetModules());
  afterEach(() => {
    process.exitCode = initialExitCode;
    jest.restoreAllMocks();
  });

  const startup = (): Startup => {
    const { Bootstrap } = jest.requireMock<{
      Bootstrap: jest.Mock<Startup, []>;
    }>('~/core/bootstraps/bootstrap');
    const app = Bootstrap();
    Bootstrap.mockReturnValue(app);
    return app;
  };

  it('awaits initialization and starts HTTP before enabling hot reload', async () => {
    const app = startup();
    const { Logger } =
      jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common');
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);

    jest.requireActual('~/main');
    await setImmediate();

    const callOrder = [
      app.initApp,
      app.initPipes,
      app.buildSwagger,
      app.start,
      app.enableHotReload
    ].map((method) => method.mock.invocationCallOrder[0]);
    expect(
      callOrder.every(
        (call, index) => index === 0 || call > callOrder[index - 1]
      )
    ).toBe(true);
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'application_started' })
    );
  });

  it.each([new Error('database unavailable'), 'database unavailable'])(
    'reports startup failure %s and sets a failing exit code',
    async (failure) => {
      const app = startup();
      app.initApp.mockRejectedValue(failure);
      const { Logger } =
        jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common');
      const log = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);

      jest.requireActual('~/main');
      await setImmediate();

      expect(log).toHaveBeenCalledWith(
        { event: 'application_start_failed', error: 'database unavailable' },
        expect.any(String)
      );
      expect(process.exitCode).toBe(1);
      expect(app.start).not.toHaveBeenCalled();
    }
  );
});
