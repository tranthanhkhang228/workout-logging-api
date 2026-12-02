import { WorkoutBatchResponse } from '~/workout-entries/http/responses/workout-batch.response';

export type WorkoutRetry = {
  requestHash: string;
  response: WorkoutBatchResponse | null;
};
