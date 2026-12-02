import { WorkoutEntryResponse } from '~/workout-entries/http/responses/workout-entry.response';

export type WorkoutPage = {
  entries: WorkoutEntryResponse[];
  hasMore: boolean;
};
