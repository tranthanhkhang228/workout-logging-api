import { config as loadDotEnv } from 'dotenv';
import { parse, z } from '../libs/env-parser';

loadDotEnv({ quiet: true });

process.env.TZ ??= 'UTC';

const envSchema = {
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  TZ: z.string().default('UTC'),
  APP: {
    API_PREFIX: z
      .string()
      .regex(/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/)
      .default('api/v1'),
    PORT: z.number().int().min(1).max(65535).default(3000),
    CORS_ORIGINS: z.string().default('*')
  },
  DB: {
    HOST: z.string().trim().min(1).default('127.0.0.1'),
    PORT: z.number().int().min(1).max(65535).default(5432),
    NAME: z
      .string()
      .refine((value) => value.trim().length > 0, 'Must not be blank'),
    USER: z
      .string()
      .refine((value) => value.trim().length > 0, 'Must not be blank'),
    PASSWORD: z
      .string()
      .refine((value) => value.trim().length > 0, 'Must not be blank'),
    SSL: z.boolean().default(false)
  }
};

const normalizeEnvInput = (
  input: NodeJS.ProcessEnv
): Record<string, string> => {
  const result: Record<string, string> = {};

  for (const key in input) {
    const value = input[key];

    if (value !== undefined) {
      result[key] = value;
    }
  }

  return result;
};

export const readEnvironment = (input: NodeJS.ProcessEnv = process.env) =>
  parse(normalizeEnvInput(input), envSchema);

const { DB: databaseSchema, ...appSchema } = envSchema;

export const env = {
  ...parse(normalizeEnvInput(process.env), appSchema),
  get DB() {
    return parse(normalizeEnvInput(process.env), { DB: databaseSchema }).DB;
  }
};
