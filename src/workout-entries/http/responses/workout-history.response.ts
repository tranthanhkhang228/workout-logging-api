import { ApiProperty } from '@nestjs/swagger';
import { CursorPaginationResponse } from '~/core/responses/cursor-pagination.response';
import { WorkoutEntryResponse } from './workout-entry.response';

export class WorkoutHistoryResponse extends CursorPaginationResponse {
  @ApiProperty({ type: [WorkoutEntryResponse] })
  items: WorkoutEntryResponse[];
}
