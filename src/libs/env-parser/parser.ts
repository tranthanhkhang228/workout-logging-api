import { z } from 'zod';

import { parseError, throwErrors, ParseResult } from './error';
import { getSchemaWithPreprocessor } from './prepare';
import { DeepReadonlyObject, EnvSchema, ParsedSchema, Schemas } from './type';

type ResultTree = {
  [key: string]: ParseResult | ResultTree;
};

const parseResult = (results: ResultTree): Record<string, unknown> => {
  const env: Record<string, unknown> = {};

  for (const key in results) {
    const result = results[key];

    if ('success' in result) {
      env[key] = result.value;
      continue;
    }

    env[key] = parseResult(result);
  }

  return env;
};

const getValueByPrefix = (prefix: string, env: EnvSchema): EnvSchema => {
  const result: EnvSchema = {};

  for (const key in env) {
    if (key.startsWith(prefix)) {
      result[key.slice(prefix.length)] = env[key];
    }
  }

  return result;
};

const safeParse = (envVar: EnvSchema, schema: Schemas): ResultTree => {
  const result: ResultTree = {};

  for (const key in schema) {
    const schemaItem = schema[key];
    const envValue = envVar[key];

    if (schemaItem instanceof z.ZodType) {
      const parsed = getSchemaWithPreprocessor(schemaItem).safeParse(envValue);
      result[key] = parsed.success
        ? { success: true, message: '', value: parsed.data }
        : {
            success: false,
            message: parsed.error.errors[0]?.message ?? 'Invalid value'
          };
      continue;
    }

    result[key] = safeParse(getValueByPrefix(`${key}_`, envVar), schemaItem);
  }

  return result;
};

export const parse = <T extends Schemas>(
  envVar: EnvSchema,
  schema: T
): DeepReadonlyObject<ParsedSchema<T>> => {
  const result = safeParse(envVar, schema);
  const errors = parseError(result);

  if (errors.length > 0) {
    throwErrors(errors);
  }

  return parseResult(result) as DeepReadonlyObject<ParsedSchema<T>>;
};
