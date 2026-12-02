import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DataSource } from 'typeorm';
import { HistoryQuery } from '~/workout-entries/http/dto/history.query';
import { RecordsQuery } from '~/workout-entries/http/dto/records.query';
import { LoggingEntryDto } from '~/workout-entries/http/dto/logging-entry.dto';
import { PersonalRecordsResponse } from '~/workout-entries/http/responses/personal-records.response';
import { WorkoutBatchResponse } from '~/workout-entries/http/responses/workout-batch.response';
import { WorkoutHistoryResponse } from '~/workout-entries/http/responses/workout-history.response';
import { PersonalRecordRepository } from '~/workout-entries/repositories/personal-record.repository';
import { WorkoutEntryRepository } from '~/workout-entries/repositories/workout-entry.repository';
import { WorkoutRequestRepository } from '~/workout-entries/repositories/workout-request.repository';
import { WorkoutAssertionService } from './workout.assertion.service';
import { WorkoutServiceHelper } from './workout.service.helper';

@Injectable()
export class WorkoutService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly entries: WorkoutEntryRepository,
    private readonly requests: WorkoutRequestRepository,
    private readonly personalRecords: PersonalRecordRepository,
    private readonly assertions: WorkoutAssertionService,
    private readonly helper: WorkoutServiceHelper
  ) {}

  async log(
    userId: string,
    entries: LoggingEntryDto[],
    key?: string
  ): Promise<WorkoutBatchResponse> {
    return this.dataSource.transaction('READ COMMITTED', async (manager) => {
      if (key !== undefined) {
        const hash = createHash('sha256')
          .update(JSON.stringify(entries))
          .digest('hex');
        const retry = await this.requests.claim(manager, userId, key, hash);
        this.assertions.assertRetryMatches(retry.requestHash, hash);
        if (retry.response) return retry.response;
      }

      const response = {
        entries: await this.entries.logEntries(manager, userId, entries)
      };
      if (key !== undefined)
        await this.requests.complete(manager, userId, key, response);
      return response;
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
    const { entries, hasMore } = await this.entries.history(
      userId,
      filters,
      cursor
    );
    const last = entries.at(-1);
    const nextCursor =
      hasMore && last
        ? Buffer.from(
            JSON.stringify({ date: last.date, id: last.id, scope })
          ).toString('base64url')
        : null;
    return {
      entries,
      nextCursor,
      message: last ? null : 'no_workout_entries_found'
    };
  }

  async records(
    userId: string,
    filters: RecordsQuery
  ): Promise<PersonalRecordsResponse> {
    const results = await this.personalRecords.records(userId, filters);
    const { compareFrom, compareTo, unit } = filters;
    return {
      unit,
      primary: this.helper.recordPeriod(
        filters,
        results.find(({ period }) => period === 1)
      ),
      comparison: compareFrom
        ? this.helper.recordPeriod(
            { from: compareFrom, to: compareTo },
            results.find(({ period }) => period === 2)
          )
        : null
    };
  }
}
