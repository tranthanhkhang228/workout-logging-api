import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, MaxLength, ValidateIf } from 'class-validator';
import { IsAllowedString } from '~/core/decorators/is-allowed-string.decorator';
import { MAX_WORKOUT_TEXT_LENGTH } from '~/workout-entries/constants/workout.constant';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';
import { PeriodQuery } from './period.query';
import { IsLaterThan, WorkoutTimestamp } from './workout-validation.decorator';

export class RecordsQuery extends PeriodQuery {
  @ApiProperty({
    description: 'Exact case-insensitive exercise name.',
    maxLength: MAX_WORKOUT_TEXT_LENGTH
  })
  @MaxLength(MAX_WORKOUT_TEXT_LENGTH)
  @IsAllowedString()
  @IsNotEmpty()
  exerciseName: string;

  @ApiPropertyOptional({ enum: WeightUnitEnum, default: WeightUnitEnum.Kg })
  @IsEnum(WeightUnitEnum)
  unit = WeightUnitEnum.Kg;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Inclusive comparison lower bound. Requires compareTo.'
  })
  @ValidateIf(
    ({ compareFrom, compareTo }: RecordsQuery) =>
      compareFrom !== undefined || compareTo !== undefined
  )
  @WorkoutTimestamp()
  compareFrom?: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Exclusive comparison upper bound. Requires compareFrom.'
  })
  @ValidateIf(
    ({ compareFrom, compareTo }: RecordsQuery) =>
      compareFrom !== undefined || compareTo !== undefined
  )
  @WorkoutTimestamp()
  @IsLaterThan('compareFrom')
  compareTo?: string;
}
