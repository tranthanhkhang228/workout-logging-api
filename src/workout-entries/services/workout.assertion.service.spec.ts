import { ConflictException } from '@nestjs/common';
import { WorkoutAssertionService } from './workout.assertion.service';

describe('WorkoutAssertionService', () => {
  const service = new WorkoutAssertionService();

  it('allows logging after acquiring the date lock', () => {
    expect(() => service.assertDateLock(true)).not.toThrow();
  });

  it('reports a conflict when the lock is unavailable', () => {
    expect(() => service.assertDateLock(false)).toThrow(ConflictException);
    expect(() => service.assertDateLock(false)).toThrow(
      'someone_is_logging_on_this_date_please_try_later'
    );
  });
});
