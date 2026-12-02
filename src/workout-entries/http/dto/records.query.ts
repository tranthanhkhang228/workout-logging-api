import {
  MAX_UNIX_TIMESTAMP,
  MIN_UNIX_TIMESTAMP
} from '~/core/constants/date.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, MaxLength, ValidateIf } from 'class-validator';
import { IsAllowedString } from '~/core/decorators/is-allowed-string.decorator';
import { MAX_WORKOUT_TEXT_LENGTH } from '~/workout-entries/constants/workout.constant';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';
import { PeriodQuery } from './period.query';
import {
  IsLaterThan,
  QueryTimestamp
} from '~/core/decorators/timestamp.decorator';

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
    type: 'integer',
    minimum: MIN_UNIX_TIMESTAMP,
    maximum: MAX_UNIX_TIMESTAMP,
    description:
      'Inclusive comparison lower bound as a Unix timestamp in seconds. Requires compareTo.'
  })
  @ValidateIf(
    ({ compareFrom, compareTo }: RecordsQuery) =>
      compareFrom !== undefined || compareTo !== undefined
  )
  @QueryTimestamp()
  compareFrom?: number;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: MIN_UNIX_TIMESTAMP,
    maximum: MAX_UNIX_TIMESTAMP,
    description:
      'Exclusive comparison upper bound as a Unix timestamp in seconds. Requires compareFrom.'
  })
  @ValidateIf(
    ({ compareFrom, compareTo }: RecordsQuery) =>
      compareFrom !== undefined || compareTo !== undefined
  )
  @QueryTimestamp()
  @IsLaterThan('compareFrom')
  compareTo?: number;
}
