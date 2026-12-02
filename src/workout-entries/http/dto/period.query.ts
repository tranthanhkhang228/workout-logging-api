import {
  MAX_UNIX_TIMESTAMP,
  MIN_UNIX_TIMESTAMP
} from '~/core/constants/date.constant';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import {
  IsLaterThan,
  QueryTimestamp
} from '~/core/decorators/timestamp.decorator';

export class PeriodQuery {
  @ApiPropertyOptional({
    type: 'integer',
    minimum: MIN_UNIX_TIMESTAMP,
    maximum: MAX_UNIX_TIMESTAMP,
    description: 'Inclusive lower bound as a Unix timestamp in seconds.'
  })
  @IsOptional()
  @QueryTimestamp()
  from?: number;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: MIN_UNIX_TIMESTAMP,
    maximum: MAX_UNIX_TIMESTAMP,
    description: 'Exclusive upper bound as a Unix timestamp in seconds.'
  })
  @IsOptional()
  @QueryTimestamp()
  @IsLaterThan('from')
  to?: number;
}
