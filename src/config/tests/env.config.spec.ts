import { readEnvironment } from '~/config/env.config';

describe('env.config', () => {
  it('reads the application runtime settings', () => {
    const env = readEnvironment({
      DB_NAME: 'workout',
      DB_USER: 'local',
      DB_PASSWORD: 'example',
      NODE_ENV: 'production',
      TZ: 'UTC',
      APP_API_PREFIX: 'api/v1',
      APP_PORT: '3001',
      APP_CORS_ORIGINS: 'http://localhost:5173'
    });

    expect(env.NODE_ENV).toBe('production');
    expect(env.TZ).toBe('UTC');
    expect(env.APP).toEqual({
      API_PREFIX: 'api/v1',
      PORT: 3001,
      CORS_ORIGINS: 'http://localhost:5173'
    });
  });
});
