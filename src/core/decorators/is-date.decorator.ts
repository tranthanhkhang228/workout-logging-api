import { isISO8601, ValidateBy } from 'class-validator';
import { DATE_REGEX } from '~/core/constants/date.constant';

export const IsDate = (): PropertyDecorator =>
  ValidateBy({
    name: 'isCalendarDate',
    validator: {
      validate: (value: unknown): boolean => {
        if (typeof value !== 'string') return false;

        const match = DATE_REGEX.exec(value);
        if (!match) return false;

        const [, month, day, year] = match;

        return (
          year !== '0000' &&
          isISO8601(`${year}-${month}-${day}`, { strict: true })
        );
      },
      defaultMessage: (args): string =>
        `${args?.property ?? 'Value'} must be a valid calendar date in MM/DD/YYYY format`
    }
  });
