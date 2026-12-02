import { join } from 'node:path';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import { env, readEnvironment } from './env.config';

export const getDatabaseConfig = (
  settings: ReturnType<typeof readEnvironment> = env
): PostgresConnectionOptions => {
  const database = settings.DB;
  const root = join(__dirname, '..');
  const extension = __filename.endsWith('.ts') ? 'ts' : 'js';
  return {
    type: 'postgres',
    host: database.HOST,
    port: database.PORT,
    database: database.NAME,
    username: database.USER,
    password: database.PASSWORD,
    ssl: database.SSL,
    synchronize: false,
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    extra: { options: '-c timezone=UTC' },
    entities: [
      join(root, `*.entity.${extension}`),
      join(root, '!(core|libs)', '**', `*.entity.${extension}`)
    ],
    migrations: [
      join(root, 'database', 'migrations', `*.${extension}`),
      join(root, '**', 'databases', 'migrations', `*.migration.${extension}`)
    ]
  };
};
