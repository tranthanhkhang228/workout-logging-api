type ErrorResult = {
  key: string;
  message: string;
};

type ResultTree = {
  [key: string]: ParseResult | ResultTree;
};

export type ParseResult = {
  success: boolean;
  message: string;
  value?: unknown;
};

const isParseResult = (value: ParseResult | ResultTree): value is ParseResult =>
  'success' in value;

export const parseError = (result: ResultTree): ErrorResult[] => {
  const errors: ErrorResult[] = [];

  for (const key in result) {
    const schemaItem = result[key];

    if (isParseResult(schemaItem)) {
      if (!schemaItem.success) {
        errors.push({ key, message: schemaItem.message });
      }

      continue;
    }

    const childErrors = parseError(schemaItem);

    for (const childError of childErrors) {
      errors.push({
        key: `${key}_${childError.key}`,
        message: childError.message
      });
    }
  }

  return errors;
};

export const throwErrors = (errors: ErrorResult[]): never => {
  const errorMessages = errors.map(
    (error): string => `${error.key}: ${error.message}`
  );
  const message = `\n${errorMessages.join('\n')}`;

  throw new Error(message);
};
