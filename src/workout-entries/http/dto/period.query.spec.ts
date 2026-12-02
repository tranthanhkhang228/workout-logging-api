import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PeriodQuery } from './period.query';

describe('PeriodQuery', () => {
  it.each([{}, { from: '0' }, { to: '1' }, { from: '0', to: '1' }])(
    'accepts optional and exclusive bounds %j',
    (input) => {
      expect(validateSync(plainToInstance(PeriodQuery, input))).toEqual([]);
    }
  );

  it.each([
    { from: '-1' },
    { from: '0.5' },
    { to: '4133980800' },
    { from: '1', to: '1' },
    { from: '2', to: '1' }
  ])('rejects invalid and reversed bounds %j', (input) => {
    expect(validateSync(plainToInstance(PeriodQuery, input))).toHaveLength(1);
  });
});
