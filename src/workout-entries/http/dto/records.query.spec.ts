import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';
import { RecordsQuery } from './records.query';

describe('RecordsQuery', () => {
  it('defaults to kilograms and accepts an absent comparison', () => {
    const dto = plainToInstance(RecordsQuery, { exerciseName: 'Deadlift' });
    expect(dto.unit).toBe(WeightUnitEnum.Kg);
    expect(validateSync(dto)).toEqual([]);
  });

  it('converts both comparison bounds to numbers, including zero', () => {
    const dto = plainToInstance(RecordsQuery, {
      exerciseName: 'Deadlift',
      compareFrom: '0',
      compareTo: '1',
      unit: 'st'
    });
    expect(dto).toMatchObject({ compareFrom: 0, compareTo: 1 });
    expect(validateSync(dto)).toEqual([]);
  });

  it.each([
    [{ compareFrom: '0' }, 'compareTo'],
    [{ compareTo: '1' }, 'compareFrom'],
    [{ compareFrom: '1', compareTo: '1' }, 'compareTo'],
    [{ unit: 'oz' }, 'unit'],
    [{ exerciseName: '' }, 'exerciseName']
  ])('rejects an invalid or incomplete PR query %j', (input, property) => {
    const dto = plainToInstance(RecordsQuery, {
      exerciseName: 'Deadlift',
      ...input
    });
    expect(validateSync(dto).map((error) => error.property)).toContain(
      property
    );
  });
});
