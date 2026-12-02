import { BadRequestException, Injectable } from '@nestjs/common';
import dayjs from 'dayjs';
import Decimal from 'decimal.js';
import {
  DATE_FORMAT,
  MIN_UNIX_TIMESTAMP,
  MAX_UNIX_TIMESTAMP
} from '~/core/constants/date.constant';
import { KILOGRAMS_PER_UNIT } from '~/workout-entries/constants/weight-conversion.constant';
import { WorkoutEntryEntity } from '~/workout-entries/entities/workout-entry.entity';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';
import { PeriodQuery } from '~/workout-entries/http/dto/period.query';
import { RecordPeriodResponse } from '~/workout-entries/http/responses/record-period.response';
import { WorkoutEntryResponse } from '~/workout-entries/http/responses/workout-entry.response';
import { RecordPeriodResult } from '~/workout-entries/types/record-period-result.type';

// Preserve every digit of a submitted number multiplied by the exact conversion factor.
const WeightDecimal = Decimal.clone({ precision: 40 });

@Injectable()
export class WorkoutServiceHelper {
  resolveLogDate(date: string, timezone: string): number {
    const localDate = dayjs.tz(date, DATE_FORMAT, timezone);
    const timestamp = localDate.startOf('day').unix();

    if (
      localDate.format(DATE_FORMAT) !== date ||
      timestamp < MIN_UNIX_TIMESTAMP ||
      timestamp > MAX_UNIX_TIMESTAMP
    ) {
      throw new BadRequestException('invalid_workout_date');
    }

    return timestamp;
  }

  weightInKilograms(weight: string, unit: WeightUnitEnum): string {
    return unit === WeightUnitEnum.Kg
      ? weight
      : new WeightDecimal(weight).times(KILOGRAMS_PER_UNIT[unit]).toString();
  }

  entryResponse(entry: WorkoutEntryEntity): WorkoutEntryResponse {
    return {
      id: entry.id,
      userId: entry.userId,
      date: entry.date,
      exerciseName: entry.exerciseName,
      muscleGroup: entry.muscleGroup,
      sets: entry.sets.map(({ reps, weight, unit, weightKg }) => ({
        reps,
        weight: Number(weight),
        unit,
        weightKg: Number(weightKg)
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
