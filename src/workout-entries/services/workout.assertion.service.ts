import { ConflictException, Injectable } from '@nestjs/common';

@Injectable()
export class WorkoutAssertionService {
  assertDateLock(acquired: boolean): void {
    if (!acquired)
      throw new ConflictException(
        'someone_is_logging_on_this_date_please_try_later'
      );
  }
}
