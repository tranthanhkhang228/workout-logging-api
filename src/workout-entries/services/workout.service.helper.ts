import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { unixTimestampToDate } from '~/core/helpers/timestamp.helper';
import { LoggingEntryDto } from '~/workout-entries/http/dto/logging-entry.dto';
import { WorkoutBatchResponse } from '~/workout-entries/http/responses/workout-batch.response';
import { StoredWorkoutBatch } from '~/workout-entries/types/stored-workout-batch.type';
import { PeriodQuery } from '~/workout-entries/http/dto/period.query';
import { RecordPeriodResponse } from '~/workout-entries/http/responses/record-period.response';
import { RecordPeriodResult } from '~/workout-entries/types/record-period-result.type';

@Injectable()
export class WorkoutServiceHelper {
  hashLogEntries(entries: LoggingEntryDto[]): string {
    // Keep whole-second submissions compatible with retry keys stored before the API switched from ISO dates.
    const normalized = entries.map((entry) => ({
      ...entry,
      date: unixTimestampToDate(entry.date).toISOString()
    }));
    return createHash('sha256')
      .update(JSON.stringify(normalized))
      .digest('hex');
  }

  readStoredBatch(batch: StoredWorkoutBatch): WorkoutBatchResponse {
    return {
      entries: batch.entries.map((entry) => ({
        ...entry,
        date:
          typeof entry.date === 'number'
            ? entry.date
            : Math.floor(Date.parse(entry.date) / 1000)
      }))
    };
  }

  recordPeriod(
    bounds: PeriodQuery,
    result?: RecordPeriodResult
  ): RecordPeriodResponse {
    return {
      from: bounds.from ?? null,
      to: bounds.to ?? null,
      heaviestSet: result?.heaviestSet ?? null,
      highestVolumeSet: result?.highestVolumeSet ?? null,
      bestEstimatedOneRepMax: result?.bestEstimatedOneRepMax ?? null,
      message: result ? null : 'no_personal_records_found'
    };
  }
}
