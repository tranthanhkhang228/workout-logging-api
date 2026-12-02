import { z } from 'zod';

type Primitive = string | number | boolean | undefined | null;

export type DeepReadonlyArray<T> = readonly DeepReadonly<T>[];

export type DeepReadonly<T> = T extends Primitive
  ? T
  : T extends (infer U)[]
    ? DeepReadonlyArray<U>
    : DeepReadonlyObject<T>;

export type DeepReadonlyObject<T> = {
  readonly [P in keyof T]: DeepReadonly<T[P]>;
};

export type SimpleSchema<TOut = unknown, TIn = unknown> = z.ZodType<
  TOut,
  z.ZodTypeDef,
  TIn
>;

export type NestedSchema = {
  [key: string]: SimpleSchema | NestedSchema;
};

export type Schemas = Record<string, SimpleSchema | NestedSchema>;

export type ParsedSchema<T extends Schemas> = {
  [K in keyof T]: T[K] extends SimpleSchema<infer TOut>
    ? TOut
    : T[K] extends Schemas
      ? ParsedSchema<T[K]>
      : never;
};

export type EnvSchema = Record<string, string>;

export const assertNever = (value: never): never => {
  throw new Error(`Unexpected value: ${String(value)}`);
};
