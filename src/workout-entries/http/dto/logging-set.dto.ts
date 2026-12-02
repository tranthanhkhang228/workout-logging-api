import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNumber, Max, Min } from 'class-validator';
import {
  MAX_REPS,
  MAX_WEIGHT
} from '~/workout-entries/constants/workout.constant';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';

export class LoggingSetDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: MAX_REPS, example: 8 })
  @IsInt()
  @Min(1)
  @Max(MAX_REPS)
  reps: number;

  @ApiProperty({ minimum: 0, maximum: MAX_WEIGHT, example: 135 })
  @IsNumber()
  @Min(0)
  @Max(MAX_WEIGHT)
  weight: number;

  @ApiProperty({ enum: WeightUnitEnum, example: 'lb' })
  @IsEnum(WeightUnitEnum)
  unit: WeightUnitEnum;
}
