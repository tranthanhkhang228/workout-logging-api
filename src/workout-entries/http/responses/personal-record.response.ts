import { ApiProperty } from '@nestjs/swagger';
import { PERSONAL_RECORD_EXAMPLE } from '~/workout-entries/constants/workout-response-example.constant';

export class PersonalRecordResponse {
  @ApiProperty({ example: PERSONAL_RECORD_EXAMPLE.value })
  value: number;

  @ApiProperty({ example: PERSONAL_RECORD_EXAMPLE.weight })
  weight: number;

  @ApiProperty({ example: PERSONAL_RECORD_EXAMPLE.reps })
  reps: number;

  @ApiProperty({
    type: 'integer',
    description: 'Unix timestamp in seconds.',
    example: PERSONAL_RECORD_EXAMPLE.date
  })
  date: number;

  @ApiProperty({
    format: 'uuid',
    example: '01943ea5-07a0-7000-8000-000000000010'
  })
  entryId: string;
}
