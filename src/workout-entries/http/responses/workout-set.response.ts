import { ApiProperty } from '@nestjs/swagger';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';

export class WorkoutSetResponse {
  @ApiProperty({ minimum: 1 })
  reps: number;

  @ApiProperty({ minimum: 0 })
  weight: number;

  @ApiProperty({ enum: WeightUnitEnum })
  unit: WeightUnitEnum;

  @ApiProperty({ minimum: 0 })
  weightKg: number;
}
