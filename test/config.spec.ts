import { readDatabaseOptions, readHttpPort } from '../src/config';

const env = {
  POSTGRES_DB: 'workout',
  POSTGRES_USER: 'local',
  POSTGRES_PASSWORD: 'example',
};

describe('Environment configuration', () => {
  it('reads database credentials and defaults to local ports', () => {
    expect(readDatabaseOptions(env)).toMatchObject({
      type: 'postgres',
      host: '127.0.0.1',
      port: 5432,
      database: 'workout',
      username: 'local',
      password: 'example',
      synchronize: false,
    });
    expect(readHttpPort({})).toBe(3000);
  });

  it('requires nonblank credentials', () => {
    expect(() => readDatabaseOptions({ ...env, POSTGRES_DB: '' })).toThrow(
      'POSTGRES_DB',
    );
    expect(() => readDatabaseOptions({ ...env, POSTGRES_USER: ' ' })).toThrow(
      'POSTGRES_USER',
    );
    expect(() =>
      readDatabaseOptions({ ...env, POSTGRES_PASSWORD: '' }),
    ).toThrow('POSTGRES_PASSWORD');
  });

  it.each(['0', '-1', '65536', 'x', '100.5', '1e3', ''])(
    'rejects invalid port %j',
    (port) => {
      expect(() => readHttpPort({ PORT: port })).toThrow('PORT');
      expect(() =>
        readDatabaseOptions({ ...env, POSTGRES_PORT: port }),
      ).toThrow('POSTGRES_PORT');
    },
  );
});
