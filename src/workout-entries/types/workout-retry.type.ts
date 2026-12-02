import { WorkoutBatchResponse } from '../http/responses/workout-batch.response';

export type WorkoutRetry = {
  requestHash: string;
  response: WorkoutBatchResponse | null;
};
