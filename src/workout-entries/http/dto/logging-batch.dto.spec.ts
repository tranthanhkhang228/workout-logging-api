import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { MAX_BATCH_SIZE } from '~/workout-entries/constants/workout.constant';
import { LoggingBatchDto } from './logging-batch.dto';
import { LoggingEntryDto } from './logging-entry.dto';

describe('LoggingBatchDto', () => {
  const entry = {
    exerciseName: 'Deadlift',
    sets: [{ reps: 8, weight: 0, unit: 'kg' }]
  };

  it('accepts a leap day and instantiates entries at the upper batch limit', () => {
    const dto = plainToInstance(LoggingBatchDto, {
      date: '02/29/2024',
      entries: Array.from({ length: MAX_BATCH_SIZE }, () => entry)
    });
    expect(dto.entries[0]).toBeInstanceOf(LoggingEntryDto);
    expect(validateSync(dto)).toEqual([]);
  });

  it.each([
    ['date', '02/29/2025'],
    ['date', null],
    ['entries', []],
    ['entries', Array.from({ length: MAX_BATCH_SIZE + 1 }, () => entry)]
  ])('validates the batch-level %s', (property, value) => {
    const dto = plainToInstance(LoggingBatchDto, {
      date: '12/02/2026',
      entries: [entry],
      [property]: value
    });
    expect(validateSync(dto).map((error) => error.property)).toEqual([
      property
    ]);
  });
});
