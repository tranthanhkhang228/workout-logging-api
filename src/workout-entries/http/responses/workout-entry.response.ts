import { ApiProperty } from '@nestjs/swagger';
import { WorkoutSetResponse } from './workout-set.response';

export class WorkoutEntryResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty({ format: 'date-time' })
  date: string;

  @ApiProperty()
  exerciseName: string;

  @ApiProperty({ type: String, nullable: true })
  muscleGroup: string | null;

  @ApiProperty({ type: [WorkoutSetResponse] })
  sets: WorkoutSetResponse[];
}
