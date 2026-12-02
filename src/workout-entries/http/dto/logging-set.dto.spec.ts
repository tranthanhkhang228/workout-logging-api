import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LoggingSetDto } from './logging-set.dto';

describe('LoggingSetDto', () => {
  it.each([
    { reps: 1, weight: 0, unit: 'kg' },
    { reps: 100, weight: 1000, unit: 'lb' },
    { reps: 8, weight: 1.25, unit: 'st' }
  ])('accepts valid and boundary values %j', (input) => {
    expect(validateSync(plainToInstance(LoggingSetDto, input))).toEqual([]);
  });

  it.each([
    ['reps', 0],
    ['reps', 101],
    ['reps', 1.5],
    ['reps', '8'],
    ['weight', -1],
    ['weight', 1001],
    ['weight', NaN],
    ['weight', Infinity],
    ['weight', '0'],
    ['weight', null],
    ['unit', 'oz'],
    ['unit', 'stone']
  ])('rejects invalid %s value %j', (property, value) => {
    const dto = plainToInstance(LoggingSetDto, {
      reps: 8,
      weight: 0,
      unit: 'kg',
      [property]: value
    });
    expect(validateSync(dto).map((error) => error.property)).toEqual([
      property
    ]);
  });
});
