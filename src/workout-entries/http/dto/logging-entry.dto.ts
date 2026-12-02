import {
  MAX_UNIX_TIMESTAMP,
  MIN_UNIX_TIMESTAMP
} from '~/core/constants/date.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsObject,
  IsOptional,
  MaxLength,
  ValidateNested
} from 'class-validator';
import { IsAllowedString } from '~/core/decorators/is-allowed-string.decorator';
import {
  MAX_SET_COUNT,
  MAX_WORKOUT_TEXT_LENGTH
} from '~/workout-entries/constants/workout.constant';
import { LoggingSetDto } from './logging-set.dto';
import { Timestamp } from '~/core/decorators/timestamp.decorator';

export class LoggingEntryDto {
  @ApiProperty({
    type: 'integer',
    minimum: MIN_UNIX_TIMESTAMP,
    maximum: MAX_UNIX_TIMESTAMP,
    description: 'Unix timestamp in seconds.',
    example: 1796178600
  })
  @Timestamp()
  date: number;

  @ApiProperty({ example: 'Bench Press', maxLength: MAX_WORKOUT_TEXT_LENGTH })
  @MaxLength(MAX_WORKOUT_TEXT_LENGTH)
  @IsAllowedString()
  @IsNotEmpty()
  exerciseName: string;

  @ApiProperty({ type: [LoggingSetDto], minItems: 1, maxItems: MAX_SET_COUNT })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_SET_COUNT)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => LoggingSetDto)
  sets: LoggingSetDto[];

  @ApiPropertyOptional({ example: 'Chest', maxLength: MAX_WORKOUT_TEXT_LENGTH })
  @IsOptional()
  @MaxLength(MAX_WORKOUT_TEXT_LENGTH)
  @IsAllowedString()
  @IsNotEmpty()
  muscleGroup?: string;
}
