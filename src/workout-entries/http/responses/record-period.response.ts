import { ApiProperty } from '@nestjs/swagger';
import { PERSONAL_RECORD_EXAMPLE } from '~/workout-entries/constants/workout-response-example.constant';
import { PersonalRecordResponse } from './personal-record.response';

export class RecordPeriodResponse {
  @ApiProperty({
    type: String,
    nullable: true,
    format: 'date-time',
    example: '2026-12-01T00:00:00.000Z'
  })
  from: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'date-time',
    example: '2027-01-01T00:00:00.000Z'
  })
  to: string | null;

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
