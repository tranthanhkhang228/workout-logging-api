import { StoredWorkoutBatch } from '~/workout-entries/types/stored-workout-batch.type';

export type WorkoutRetry = {
  requestHash: string;
  response: StoredWorkoutBatch | null;
};
