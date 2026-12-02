import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { generateId } from '~/core/helpers/id.helper';
import { WORKOUT_SET_SAVE_CHUNK_SIZE } from '~/workout-entries/constants/workout.constant';
import { WorkoutEntryEntity } from '~/workout-entries/entities/workout-entry.entity';
import { WorkoutSetEntity } from '~/workout-entries/entities/workout-set.entity';
import { HistoryQuery } from '~/workout-entries/http/dto/history.query';
import { RecordsQuery } from '~/workout-entries/http/dto/records.query';
import { LoggingBatchDto } from '~/workout-entries/http/dto/logging-batch.dto';
import { PersonalRecordsResponse } from '~/workout-entries/http/responses/personal-records.response';
import { WorkoutBatchResponse } from '~/workout-entries/http/responses/workout-batch.response';
import { WorkoutHistoryResponse } from '~/workout-entries/http/responses/workout-history.response';
import { PersonalRecordRepository } from '~/workout-entries/repositories/personal-record.repository';
import { WorkoutEntryRepository } from '~/workout-entries/repositories/workout-entry.repository';
import { WorkoutAssertionService } from './workout.assertion.service';
import { WorkoutServiceHelper } from './workout.service.helper';

@Injectable()
export class WorkoutService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly entryRepo: WorkoutEntryRepository,
    private readonly recordRepo: PersonalRecordRepository,
    private readonly assertions: WorkoutAssertionService,
    private readonly helper: WorkoutServiceHelper
  ) {}

  async log(
    userId: string,
    batch: LoggingBatchDto,
    timezone: string
  ): Promise<WorkoutBatchResponse> {
    const date = this.helper.resolveLogDate(batch.date, timezone);
    return this.dataSource.transaction('READ COMMITTED', async (manager) => {
      this.assertions.assertDateLock(
        await this.entryRepo.tryLockDate(manager, userId, date)
      );

      const entries = await manager.getRepository(WorkoutEntryEntity).save(
        batch.entries.map(({ exerciseName, muscleGroup }) => ({
          id: generateId(),
          userId,
          date,
          exerciseName,
          muscleGroup: muscleGroup ?? null
        }))
      );
      const sets = entries.flatMap(({ id }, index) =>
        batch.entries[index].sets.map((set, position) => {
          const weight = String(set.weight);

          return {
            id: generateId(),
            entryId: id,
            position,
            reps: set.reps,
            weight,
            unit: set.unit,
            weightKg: this.helper.weightInKilograms(weight, set.unit)
          };
        })
      );

      await manager
        .getRepository(WorkoutSetEntity)
        .save(
          sets,
          sets.length > WORKOUT_SET_SAVE_CHUNK_SIZE
            ? { chunk: WORKOUT_SET_SAVE_CHUNK_SIZE }
            : undefined
        );

      return {
        entries: await this.entryRepo.readEntries(
          manager,
          entries.map(({ id }) => id)
        )
      };
    });
  }

  async history(
    userId: string,
    filters: HistoryQuery
  ): Promise<WorkoutHistoryResponse> {
    const scope = this.assertions.cursorScope(userId, filters);
    const cursor = filters.cursor
      ? this.assertions.readCursor(filters.cursor, scope)
      : undefined;
    const { entries, nextAnchor } = await this.entryRepo.history(
      userId,
      filters,
      cursor
    );
    const nextCursor = nextAnchor
      ? Buffer.from(JSON.stringify({ ...nextAnchor, scope })).toString(
          'base64url'
        )
      : null;

    return {
      entries,
      nextCursor,
      message: entries.length ? null : 'no_workout_entries_found'
    };
  }

  async records(
    userId: string,
    filters: RecordsQuery
  ): Promise<PersonalRecordsResponse> {
    const results = await this.recordRepo.records(userId, filters);
    const { compareFrom, compareTo, unit } = filters;
    return {
      unit,
      primary: this.helper.recordPeriod(
        filters,
        results.find(({ period }) => period === 1)
      ),
      comparison:
        compareFrom !== undefined
          ? this.helper.recordPeriod(
              { from: compareFrom, to: compareTo },
              results.find(({ period }) => period === 2)
            )
          : null
    };
  }
}
