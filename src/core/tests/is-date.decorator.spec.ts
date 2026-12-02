import { validateSync } from 'class-validator';
import { IsDate } from '~/core/decorators/is-date.decorator';

class DateInput {
  @IsDate()
  date!: unknown;
}

describe('IsDate', () => {
  it.each(['02/29/2024', '02/29/2000', '01/01/1970', '12/31/9999'])(
    'accepts the valid calendar date %s',
    (date) => {
      expect(validateSync(Object.assign(new DateInput(), { date }))).toEqual(
        []
      );
    }
  );

  it.each([
    '2/29/2024',
    '2024-02-29',
    ' 02/29/2024 ',
    '00/01/2024',
    '04/31/2024',
    '02/29/1900',
    '01/01/0000',
    20240229,
    undefined,
    null
  ])('rejects invalid date input %j', (date) => {
    expect(
      validateSync(Object.assign(new DateInput(), { date }))
    ).toMatchObject([
      {
        property: 'date',
        constraints: {
          isCalendarDate:
            'date must be a valid calendar date in MM/DD/YYYY format'
        }
      }
    ]);
  });
});
