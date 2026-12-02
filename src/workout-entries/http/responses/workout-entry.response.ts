import { ApiProperty } from '@nestjs/swagger';
import { WorkoutSetResponse } from './workout-set.response';

export class WorkoutEntryResponse {
  @ApiProperty({
    format: 'uuid',
    example: '01943ea5-07a0-7000-8000-000000000010'
  })
  id: string;

  @ApiProperty({
    format: 'uuid',
    example: '01943ea5-07a0-7000-8000-000000000001'
  })
  userId: string;

  @ApiProperty({
    type: 'integer',
    description: 'Unix timestamp in seconds.',
    example: 1796144400
  })
  date: number;

  @ApiProperty({ example: 'Bench Press' })
  exerciseName: string;

  @ApiProperty({ type: String, nullable: true, example: 'Chest' })
  muscleGroup: string | null;

  @ApiProperty({ type: [WorkoutSetResponse] })
  sets: WorkoutSetResponse[];
}
