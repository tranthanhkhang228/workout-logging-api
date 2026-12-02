import { ValueTransformer } from 'typeorm';
import { isNil } from 'lodash';
import { unixTimestampToDate } from '~/core/helpers/timestamp.helper';

export class TimestampTransformer implements ValueTransformer {
  to(value?: number | Date | null): Date | null | undefined {
    if (isNil(value)) {
      return value;
    }

    if (typeof value === 'number') {
      return unixTimestampToDate(value);
    }

    return value;
  }

  from(value?: Date | string | number | null): number | null | undefined {
    if (isNil(value)) {
      return value;
    }

    return Math.round(new Date(value).getTime() / 1000);
  }
}
