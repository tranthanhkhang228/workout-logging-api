import { WorkoutEntryResponse } from '../http/responses/workout-entry.response';

export type WorkoutPage = {
  entries: WorkoutEntryResponse[];
  hasMore: boolean;
};
