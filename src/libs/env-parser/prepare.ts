import { z } from 'zod';

type AnyDef = z.ZodTypeDef & {
  typeName: z.ZodFirstPartyTypeKind;
  innerType?: z.ZodTypeAny;
  schema?: z.ZodTypeAny;
  value?: unknown;
};

type Preprocessor = (arg: unknown) => unknown;

const { ZodFirstPartyTypeKind: TypeName } = z;

const passThrough: Preprocessor = (arg) => arg;

const parseNumber: Preprocessor = (arg) => {
  if (typeof arg === 'string' && /^-?\d+(\.\d+)?$/.test(arg)) {
    return Number(arg);
  }

  return arg;
};

const parseBigInt: Preprocessor = (arg) => {
  if (typeof arg === 'string' && /^-?\d+$/.test(arg)) {
    return BigInt(arg);
  }

  return arg;
};

const parseBoolean: Preprocessor = (arg) => {
  if (typeof arg !== 'string') {
    return arg;
  }

  const argLower = arg.toLowerCase();

  if (['true', 'yes', '1'].includes(argLower)) {
    return true;
  }

  if (['false', 'no', '0'].includes(argLower)) {
    return false;
  }

  return arg;
};

const parseJson: Preprocessor = (arg) => {
  if (!arg) {
    return arg;
  }

  return JSON.parse(typeof arg === 'string' ? arg : JSON.stringify(arg));
};

const parseDate: Preprocessor = (arg) => {
  if (arg == null) {
    return arg;
  }

  return new Date(typeof arg === 'string' ? arg : JSON.stringify(arg));
};

const parseNull: Preprocessor = (arg) => arg ?? null;

const withInnerType = (
  schema: z.ZodTypeAny,
  key: 'innerType' | 'schema'
): Preprocessor => {
  const def = schema._def as AnyDef;
  const inner = def[key];

  if (!inner) {
    return passThrough;
  }

  return getPreprocessorByZodType(inner);
};

const parseOptional = (schema: z.ZodTypeAny): Preprocessor => {
  const pp = withInnerType(schema, 'innerType');

  return (arg) => {
    if (arg === undefined) {
      return arg;
    }

    return pp(arg);
  };
};

const parseNullable = (schema: z.ZodTypeAny): Preprocessor => {
  const pp = withInnerType(schema, 'innerType');

  return (arg) => {
    if (arg == null) {
      return null;
    }

    return pp(arg);
  };
};

const parseLiteral = (schema: z.ZodTypeAny): Preprocessor => {
  const def = schema._def as AnyDef;

  switch (typeof def.value) {
    case 'number':
      return parseNumber;
    case 'string':
      return passThrough;
    case 'boolean':
      return parseBoolean;
    default:
      return passThrough;
  }
};

const getUnsupportedTypeError = (typeName: string): never => {
  throw new Error(`Zod type not supported: ${typeName}`);
};

const getSimplePreprocessor = (
  typeName: z.ZodFirstPartyTypeKind
): Preprocessor | undefined => {
  const simpleMap: Partial<Record<z.ZodFirstPartyTypeKind, Preprocessor>> = {
    [TypeName.ZodString]: passThrough,
    [TypeName.ZodEnum]: passThrough,
    [TypeName.ZodUndefined]: passThrough,
    [TypeName.ZodNumber]: parseNumber,
    [TypeName.ZodBigInt]: parseBigInt,
    [TypeName.ZodBoolean]: parseBoolean,
    [TypeName.ZodArray]: parseJson,
    [TypeName.ZodObject]: parseJson,
    [TypeName.ZodTuple]: parseJson,
    [TypeName.ZodRecord]: parseJson,
    [TypeName.ZodIntersection]: parseJson,
    [TypeName.ZodDate]: parseDate,
    [TypeName.ZodNull]: parseNull
  };

  return simpleMap[typeName];
};

const getComplexPreprocessor = (
  schema: z.ZodTypeAny,
  typeName: z.ZodFirstPartyTypeKind
): Preprocessor | undefined => {
  if (typeName === TypeName.ZodEffects) return withInnerType(schema, 'schema');
  if (typeName === TypeName.ZodDefault)
    return withInnerType(schema, 'innerType');
  if (typeName === TypeName.ZodOptional) return parseOptional(schema);
  if (typeName === TypeName.ZodNullable) return parseNullable(schema);
  if (typeName === TypeName.ZodLiteral) return parseLiteral(schema);

  return undefined;
};

const throwUnsupportedType = (typeName: z.ZodFirstPartyTypeKind): never => {
  if (
    [
      TypeName.ZodDiscriminatedUnion,
      TypeName.ZodUnion,
      TypeName.ZodNativeEnum
    ].includes(typeName)
  ) {
    throw new Error(`Zod type not yet supported: "${typeName}"`);
  }

  return getUnsupportedTypeError(typeName);
};

export const getPreprocessorByZodType = (
  schema: z.ZodTypeAny
): Preprocessor => {
  const typeName = (schema._def as AnyDef).typeName;

  return (
    getSimplePreprocessor(typeName) ??
    getComplexPreprocessor(schema, typeName) ??
    throwUnsupportedType(typeName)
  );
};

export const getSchemaWithPreprocessor = <T extends z.ZodTypeAny>(
  schema: T
): z.ZodEffects<T> => z.preprocess(getPreprocessorByZodType(schema), schema);
