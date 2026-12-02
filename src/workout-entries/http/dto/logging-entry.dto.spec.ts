import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { MAX_SET_COUNT } from '~/workout-entries/constants/workout.constant';
import { LoggingEntryDto } from './logging-entry.dto';
import { LoggingSetDto } from './logging-set.dto';

describe('LoggingEntryDto', () => {
  const set = { reps: 1, weight: 0, unit: 'kg' };

  it('accepts the set limit and an omitted muscle group', () => {
    const dto = plainToInstance(LoggingEntryDto, {
      exerciseName: 'Deadlift',
      sets: Array.from({ length: MAX_SET_COUNT }, () => set)
    });
    expect(dto.sets[0]).toBeInstanceOf(LoggingSetDto);
    expect(validateSync(dto)).toEqual([]);
  });

  it.each([
    ['exerciseName', ''],
    ['exerciseName', 'a'.repeat(201)],
    ['muscleGroup', ''],
    ['muscleGroup', 'Back\0'],
    ['sets', []],
    ['sets', Array.from({ length: MAX_SET_COUNT + 1 }, () => set)]
  ])('rejects invalid %s values', (property, value) => {
    const dto = plainToInstance(LoggingEntryDto, {
      exerciseName: 'Deadlift',
      sets: [set],
      [property]: value
    });
    expect(validateSync(dto).map((error) => error.property)).toEqual([
      property
    ]);
  });
});
