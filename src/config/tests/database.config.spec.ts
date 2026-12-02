import { getDatabaseConfig } from '../database.config';
import { readEnvironment } from '../env.config';

describe('getDatabaseConfig', () => {
  it('uses the configured database in test mode without dropping its schema', () => {
    const settings = readEnvironment({
      NODE_ENV: 'test',
      DB_NAME: 'workouts',
      DB_USER: 'app',
      DB_PASSWORD: 'example'
    });
    const config = getDatabaseConfig(settings);
    expect(config).toMatchObject({
      database: 'workouts',
      port: 5432,
      ssl: false
    });
    expect(config.dropSchema).toBeUndefined();
  });

  it('uses the supplied connection without schema synchronization or startup migrations', () => {
    const settings = readEnvironment({
      DB_HOST: 'db.example.test',
      DB_PORT: '15432',
      DB_NAME: 'workouts',
      DB_USER: 'app',
      DB_PASSWORD: 'example',
      DB_SSL: 'true'
    });
    expect(getDatabaseConfig(settings)).toMatchObject({
      host: 'db.example.test',
      port: 15432,
      database: 'workouts',
      username: 'app',
      ssl: true,
      synchronize: false,
      extra: { options: '-c timezone=UTC' }
    });
    expect(getDatabaseConfig(settings).migrationsRun).not.toBe(true);
  });
});
