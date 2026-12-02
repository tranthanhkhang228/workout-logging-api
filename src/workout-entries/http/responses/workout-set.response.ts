import { ApiProperty } from '@nestjs/swagger';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';

export class WorkoutSetResponse {
  @ApiProperty({ minimum: 1, example: 8 })
  reps: number;

  @ApiProperty({ minimum: 0, example: 135 })
  weight: number;

  @ApiProperty({ enum: WeightUnitEnum, example: WeightUnitEnum.Lb })
  unit: WeightUnitEnum;

  @ApiProperty({ minimum: 0, example: 61.23496995 })
  weightKg: number;
}
