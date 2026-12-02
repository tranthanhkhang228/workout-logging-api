import { applyDecorators } from '@nestjs/common';
import { IsString, Matches, NotContains } from 'class-validator';

// PostgreSQL text cannot store the null character (U+0000).
// Example: 'Bench\u0000Press' is rejected because it contains U+0000.
const NULL_CHARACTER = '\0';

// An unpaired UTF-16 surrogate is not a valid Unicode character.
// Example: '\uD83D' is rejected, while '\uD83D\uDE00' is a valid emoji.
const WELL_FORMED_UNICODE = /^[^\p{Surrogate}]*$/u;

export const isAllowedString = (value: unknown): value is string =>
  typeof value === 'string' &&
  !value.includes(NULL_CHARACTER) &&
  WELL_FORMED_UNICODE.test(value);

export const IsAllowedString = (): PropertyDecorator =>
  applyDecorators(
    IsString(),
    NotContains(NULL_CHARACTER, {
      message: '$property must not contain null characters (U+0000)'
    }),
    Matches(WELL_FORMED_UNICODE, {
      message: '$property must not contain unpaired Unicode surrogates'
    })
  );
