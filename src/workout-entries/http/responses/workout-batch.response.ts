import { ApiProperty } from '@nestjs/swagger';
import { WorkoutEntryResponse } from './workout-entry.response';

export class WorkoutBatchResponse {
  @ApiProperty({ type: [WorkoutEntryResponse] })
  entries: WorkoutEntryResponse[];
}
