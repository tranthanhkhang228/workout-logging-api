import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { isISO8601, ValidateBy } from 'class-validator';

export const normalizeWorkoutTimestamp = (
  value: unknown
): string | undefined => {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(
      value
    ) ||
    value.startsWith('0000') ||
    !isISO8601(value, { strict: true, strictSeparator: true })
  )
    return undefined;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  const normalized = date.toISOString();
  return /^\d{4}-/.test(normalized) && !normalized.startsWith('0000')
    ? normalized
    : undefined;
};

export const WorkoutTimestamp = (): PropertyDecorator =>
  applyDecorators(
    Transform(
      ({ value }: { value: unknown }) =>
        normalizeWorkoutTimestamp(value) ?? value
    ),
    ValidateBy({
      name: 'isWorkoutTimestamp',
      validator: {
        validate: (value: unknown): boolean =>
          normalizeWorkoutTimestamp(value) !== undefined,
        defaultMessage: (args): string =>
          `${args?.property ?? 'Value'} must be an RFC 3339 timestamp with an explicit offset and at most millisecond precision`
      }
    })
  );

export const IsLaterThan = (start: string): PropertyDecorator =>
  ValidateBy({
    name: 'isLaterThan',
    validator: {
      validate: (value: unknown, args): boolean => {
        const from: unknown = args && Reflect.get(args.object, start);
        return (
          typeof from !== 'string' || typeof value !== 'string' || value > from
        );
      },
      defaultMessage: (args): string =>
        `${start} must precede ${args?.property ?? 'the end'}`
    }
  });
