import { readEnvironment } from '~/config/env.config';

const credentials = {
  DB_NAME: 'workout',
  DB_USER: 'local',
  DB_PASSWORD: 'example'
};

describe('readEnvironment', () => {
  it('reads explicit runtime settings', () => {
    const env = readEnvironment({
      ...credentials,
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

  it('ignores unrelated template settings', () => {
    const env = readEnvironment({
      ...credentials,
      APP_BASE_URL: 'obsolete',
      AUTH_JWT_SECRET: 'short',
      MAIL_SEND_FROM: 'obsolete',
      STRIPE_SECRET_KEY: ''
    });

    expect(Object.keys(env).sort()).toEqual(['APP', 'DB', 'NODE_ENV', 'TZ']);
    expect(Object.keys(env.APP).sort()).toEqual([
      'API_PREFIX',
      'CORS_ORIGINS',
      'PORT'
    ]);
  });
  it('reads database credentials and defaults to local ports and API prefix', () => {
    const env = readEnvironment(credentials);
    expect(env.DB).toMatchObject({
      HOST: '127.0.0.1',
      PORT: 5432,
      NAME: 'workout',
      USER: 'local',
      PASSWORD: 'example'
    });
    expect(env.APP).toMatchObject({ API_PREFIX: 'api/v1', PORT: 3000 });
  });

  it('requires nonblank credentials', () => {
    expect(() => readEnvironment({ ...credentials, DB_NAME: '' })).toThrow(
      'DB_NAME'
    );
    expect(() => readEnvironment({ ...credentials, DB_USER: ' ' })).toThrow(
      'DB_USER'
    );
    expect(() => readEnvironment({ ...credentials, DB_PASSWORD: '' })).toThrow(
      'DB_PASSWORD'
    );
    expect(() =>
      readEnvironment({ DB_USER: 'local', DB_PASSWORD: 'example' })
    ).toThrow('DB_NAME');
    expect(() =>
      readEnvironment({ DB_NAME: 'workout', DB_PASSWORD: 'example' })
    ).toThrow('DB_USER');
    expect(() =>
      readEnvironment({ DB_NAME: 'workout', DB_USER: 'local' })
    ).toThrow('DB_PASSWORD');
  });

  it.each(['0', '-1', '65536', 'x', '100.5', '1e3', ''])(
    'rejects invalid port %j',
    (port) => {
      expect(() => readEnvironment({ ...credentials, APP_PORT: port })).toThrow(
        'APP_PORT'
      );
      expect(() => readEnvironment({ ...credentials, DB_PORT: port })).toThrow(
        'DB_PORT'
      );
    }
  );

  it.each(['/api/v1', 'api/v1/', 'api//v1', 'api/<v1>'])(
    'rejects invalid API prefix %j',
    (prefix) => {
      expect(() =>
        readEnvironment({ ...credentials, APP_API_PREFIX: prefix })
      ).toThrow('APP_API_PREFIX');
    }
  );
});
