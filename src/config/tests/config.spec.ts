import { getDatabaseConfig } from '~/config/database.config';
import { readEnvironment } from '~/config/env.config';

const credentials = {
  DB_NAME: 'workout',
  DB_USER: 'local',
  DB_PASSWORD: 'example'
};

describe('Environment configuration', () => {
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
    expect(getDatabaseConfig(env)).toMatchObject({
      type: 'postgres',
      host: '127.0.0.1',
      port: 5432,
      database: 'workout',
      username: 'local',
      password: 'example',
      synchronize: false
    });
    expect(env.APP).toMatchObject({ API_PREFIX: 'api/v1', PORT: 3000 });
  });

  it('uses the selected database and verified TLS in test mode', () => {
    const env = readEnvironment({
      ...credentials,
      NODE_ENV: 'test',
      DB_PORT: '15432',
      DB_SSL: 'true'
    });
    const options = getDatabaseConfig(env);
    expect(options).toMatchObject({
      database: 'workout',
      port: 15432,
      ssl: true
    });
    expect(options.dropSchema).toBeUndefined();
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
