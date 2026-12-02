import { ApiProperty } from '@nestjs/swagger';
import { WorkoutBatchResponse } from './workout-batch.response';

export class WorkoutHistoryResponse extends WorkoutBatchResponse {
  @ApiProperty({ type: String, nullable: true, example: null })
  nextCursor: string | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  message: string | null;
}
