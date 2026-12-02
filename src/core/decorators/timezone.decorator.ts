import {
  BadRequestException,
  createParamDecorator,
  ExecutionContext
} from '@nestjs/common';
import type { getTimezone as GetTimezone } from 'countries-and-timezones' with { 'resolution-mode': 'import' };
import { createRequire } from 'node:module';
import { Request } from 'express';

// The package's CommonJS entry point shares its ESM declaration file.
const { getTimezone } = createRequire(__filename)(
  'countries-and-timezones'
) as {
  getTimezone: typeof GetTimezone;
};

export const Timezone = createParamDecorator<undefined, string>(
  (_data: undefined, context: ExecutionContext): string => {
    const { timezone } = context.switchToHttp().getRequest<Request>().headers;
    const zone =
      typeof timezone === 'string' ? getTimezone(timezone.trim()) : null;
    if (typeof zone?.name !== 'string') {
      throw new BadRequestException({ key: 'invalid_timezone_header' });
    }
    const name = zone.aliasOf ?? zone.name;
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: name });
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      throw new BadRequestException({ key: 'invalid_timezone_header' });
    }
    return name;
  }
);
