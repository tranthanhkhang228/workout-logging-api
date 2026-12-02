import { Injectable } from '@nestjs/common';
import { PeriodDto } from '../http/dto/workout.dto';
import { RecordPeriodResponse } from '../http/responses/record-period.response';
import { RecordPeriodResult } from '../types/record-period-result.type';

@Injectable()
export class WorkoutServiceHelper {
  recordPeriod(
    bounds: PeriodDto,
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
