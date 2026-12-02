import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, MaxLength } from 'class-validator';
import { AllowCursorPagination } from '~/core/decorators/cursor-pagination.decorator';
import { IsAllowedString } from '~/core/decorators/is-allowed-string.decorator';
import { MAX_WORKOUT_TEXT_LENGTH } from '~/workout-entries/constants/workout.constant';
import { PeriodQuery } from './period.query';

@AllowCursorPagination()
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
}
