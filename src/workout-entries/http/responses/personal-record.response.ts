import { ApiProperty } from '@nestjs/swagger';

export class PersonalRecordResponse {
  @ApiProperty()
  value: number;

  @ApiProperty()
  weight: number;

  @ApiProperty()
  reps: number;

  @ApiProperty({ format: 'date-time' })
  date: string;

  @ApiProperty({ format: 'uuid' })
  entryId: string;
}
