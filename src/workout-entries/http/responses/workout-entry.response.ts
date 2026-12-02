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

  @ApiProperty({ format: 'date-time', example: '2026-12-02T02:30:00.000Z' })
  date: string;

  @ApiProperty({ example: 'Bench Press' })
  exerciseName: string;

  @ApiProperty({ type: String, nullable: true, example: 'Chest' })
  muscleGroup: string | null;

  @ApiProperty({ type: [WorkoutSetResponse] })
  sets: WorkoutSetResponse[];
}
