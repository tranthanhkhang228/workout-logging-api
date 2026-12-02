import { Injectable } from '@nestjs/common';
import { PeriodQuery } from '~/workout-entries/http/dto/period.query';
import { RecordPeriodResponse } from '~/workout-entries/http/responses/record-period.response';
import { RecordPeriodResult } from '~/workout-entries/types/record-period-result.type';

@Injectable()
export class WorkoutServiceHelper {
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
