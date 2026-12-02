import { ApiProperty } from '@nestjs/swagger';
import { PERSONAL_RECORD_EXAMPLE } from '~/workout-entries/constants/workout-response-example.constant';
import { PersonalRecordResponse } from './personal-record.response';

export class RecordPeriodResponse {
  @ApiProperty({
    nullable: true,
    type: 'integer',
    description: 'Unix timestamp in seconds.',
    example: 1796083200
  })
  from: number | null;

  @ApiProperty({
    nullable: true,
    type: 'integer',
    description: 'Unix timestamp in seconds.',
    example: 1798761600
  })
  to: number | null;

  @ApiProperty({
    type: PersonalRecordResponse,
    nullable: true,
    example: PERSONAL_RECORD_EXAMPLE
  })
  heaviestSet: PersonalRecordResponse | null;

  @ApiProperty({
    type: PersonalRecordResponse,
    nullable: true,
    example: { ...PERSONAL_RECORD_EXAMPLE, value: 489.87976 }
  })
  highestVolumeSet: PersonalRecordResponse | null;

  @ApiProperty({
    type: PersonalRecordResponse,
    nullable: true,
    example: { ...PERSONAL_RECORD_EXAMPLE, value: 77.564295 }
  })
  bestEstimatedOneRepMax: PersonalRecordResponse | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  message: string | null;
}
