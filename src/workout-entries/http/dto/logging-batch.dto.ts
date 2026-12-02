import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsObject,
  ValidateNested
} from 'class-validator';
import { MAX_BATCH_SIZE } from '~/workout-entries/constants/workout.constant';
import { LoggingEntryDto } from './logging-entry.dto';

export class LoggingBatchDto {
  @ApiProperty({
    type: [LoggingEntryDto],
    minItems: 1,
    maxItems: MAX_BATCH_SIZE
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_BATCH_SIZE)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => LoggingEntryDto)
  entries: LoggingEntryDto[];
}
