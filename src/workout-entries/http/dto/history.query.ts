import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  IsOptional
} from 'class-validator';
import { IsAllowedString } from '~/core/decorators/is-allowed-string.decorator';
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MAX_WORKOUT_TEXT_LENGTH
} from '~/workout-entries/constants/workout.constant';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';
import { PeriodQuery } from './period.query';

export class HistoryQuery extends PeriodQuery {
  @ApiPropertyOptional({
    description: 'Literal case-insensitive substring.',
    maxLength: MAX_WORKOUT_TEXT_LENGTH
  })
  @IsOptional()
  @MaxLength(MAX_WORKOUT_TEXT_LENGTH)
  @IsAllowedString()
  @IsNotEmpty()
  exerciseName?: string;

  @ApiPropertyOptional({
    description: 'Exact case-insensitive muscle group.',
    maxLength: MAX_WORKOUT_TEXT_LENGTH
  })
  @IsOptional()
  @MaxLength(MAX_WORKOUT_TEXT_LENGTH)
  @IsAllowedString()
  @IsNotEmpty()
  muscleGroup?: string;

  @ApiPropertyOptional({ enum: WeightUnitEnum })
  @IsOptional()
  @IsEnum(WeightUnitEnum)
  unit?: WeightUnitEnum;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: MAX_PAGE_SIZE,
    default: DEFAULT_PAGE_SIZE
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^\d+$/.test(value)
      ? Number(value)
      : Number.NaN
  )
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit = DEFAULT_PAGE_SIZE;

  @ApiPropertyOptional({
    description: 'Next-page cursor from the same filters.'
  })
  @IsOptional()
  @IsString()
  @Length(1, 1024)
  cursor?: string;
}
