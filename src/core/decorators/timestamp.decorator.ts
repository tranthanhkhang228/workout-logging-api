import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { ValidateBy } from 'class-validator';
import dayjs from 'dayjs';
import {
  MAX_UNIX_TIMESTAMP,
  MIN_UNIX_TIMESTAMP
} from '~/core/constants/date.constant';

export const Timestamp = (): PropertyDecorator =>
  ValidateBy({
    name: 'isUnixTimestamp',
    validator: {
      validate: (value: unknown): boolean =>
        typeof value === 'number' &&
        Number.isSafeInteger(value) &&
        dayjs.unix(value).isValid() &&
        value >= MIN_UNIX_TIMESTAMP &&
        value <= MAX_UNIX_TIMESTAMP,
      defaultMessage: (args): string =>
        `${args?.property ?? 'Value'} must be a Unix timestamp in whole seconds between ${MIN_UNIX_TIMESTAMP} and ${MAX_UNIX_TIMESTAMP}`
    }
  });

export const QueryTimestamp = (): PropertyDecorator =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : value
    ),
    Timestamp()
  );

export const IsLaterThan = (start: string): PropertyDecorator =>
  ValidateBy({
    name: 'isLaterThan',
    validator: {
      validate: (value: unknown, args): boolean => {
        const from: unknown = args && Reflect.get(args.object, start);
        return (
          typeof from !== 'number' || typeof value !== 'number' || value > from
        );
      },
      defaultMessage: (args): string =>
        `${start} must precede ${args?.property ?? 'the end'}`
    }
  });
