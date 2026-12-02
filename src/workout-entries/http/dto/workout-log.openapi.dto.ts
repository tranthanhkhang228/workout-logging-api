import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  MAX_BATCH_SIZE,
  MAX_SET_COUNT,
  MAX_WEIGHT
} from '~/workout-entries/constants/workout.constant';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';

class LoggingSetDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647, example: 8 })
  reps: number;

  @ApiProperty({ minimum: 0, maximum: MAX_WEIGHT, example: 135 })
  weight: number;

  @ApiProperty({ enum: WeightUnitEnum, example: 'lb' })
  unit: WeightUnitEnum;
}

export class LoggingEntryDto {
  @ApiProperty({ format: 'date-time', example: '2026-12-02T09:30:00+07:00' })
  date: string;

  @ApiProperty({ example: 'Bench Press' })
  exerciseName: string;

  @ApiPropertyOptional({ example: 'Chest' })
  muscleGroup?: string;

  @ApiProperty({ type: [LoggingSetDto], minItems: 1, maxItems: MAX_SET_COUNT })
  sets: LoggingSetDto[];
}

export class LoggingBatchDto {
  @ApiProperty({
    type: [LoggingEntryDto],
    minItems: 1,
    maxItems: MAX_BATCH_SIZE
  })
  entries: LoggingEntryDto[];
}
