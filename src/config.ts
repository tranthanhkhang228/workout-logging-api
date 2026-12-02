import { config } from 'dotenv';
import { join } from 'node:path';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';

export function loadEnvironment(): void {
  config({ quiet: true });
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (!value?.trim()) {
    throw new Error(`${name} must be set`);
  }
  return value;
}

function readPort(
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
): number {
  const value = env[name];
  if (value === undefined) {
    return fallback;
  }

  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65_535) {
    throw new Error(`${name} must be a port number between 1 and 65535`);
  }
  return port;
}

export function readHttpPort(env: NodeJS.ProcessEnv = process.env): number {
  return readPort(env, 'PORT', 3000);
}

export function readDatabaseOptions(
  env: NodeJS.ProcessEnv = process.env,
): PostgresConnectionOptions {
  return {
    type: 'postgres',
    host: env.POSTGRES_HOST?.trim() || '127.0.0.1',
    port: readPort(env, 'POSTGRES_PORT', 5432),
    database: required(env, 'POSTGRES_DB'),
    username: required(env, 'POSTGRES_USER'),
    password: required(env, 'POSTGRES_PASSWORD'),
    synchronize: false,
    entities: [join(__dirname, '**', '*.entity.{js,ts}')],
    migrations: [join(__dirname, 'database', 'migrations', '*.{js,ts}')],
  };
}
