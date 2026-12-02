import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsLaterThan, WorkoutTimestamp } from './workout-validation.decorator';

export class PeriodQuery {
  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Inclusive lower bound.'
  })
  @IsOptional()
  @WorkoutTimestamp()
  from?: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Exclusive upper bound.'
  })
  @IsOptional()
  @WorkoutTimestamp()
  @IsLaterThan('from')
  to?: string;
}
