import { isNil } from 'lodash';

export const parseCsvQueryArray = (value: unknown): unknown[] | undefined => {
  if (isNil(value) || value === '') {
    return undefined;
  }

  const values: unknown[] = Array.isArray(value) ? value : [value];
  const items = values.flatMap((item): unknown[] => {
    if (typeof item === 'string') {
      return item
        .split(',')
        .map((part): string => part.trim())
        .filter(Boolean);
    }

    if (
      item !== null &&
      (typeof item === 'object' || typeof item === 'function')
    ) {
      return [item];
    }

    return [String(item)];
  });

  return items.length > 0 ? items : undefined;
};
