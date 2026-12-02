import { ApiProperty } from '@nestjs/swagger';
import { PersonalRecordResponse } from './personal-record.response';

export class RecordPeriodResponse {
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  from: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  to: string | null;

  @ApiProperty({ type: PersonalRecordResponse, nullable: true })
  heaviestSet: PersonalRecordResponse | null;

  @ApiProperty({ type: PersonalRecordResponse, nullable: true })
  highestVolumeSet: PersonalRecordResponse | null;

  @ApiProperty({ type: PersonalRecordResponse, nullable: true })
  bestEstimatedOneRepMax: PersonalRecordResponse | null;

  @ApiProperty({ type: String, nullable: true })
  message: string | null;
}
