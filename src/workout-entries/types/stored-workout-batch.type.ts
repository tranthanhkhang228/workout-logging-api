import { WorkoutEntryResponse } from '~/workout-entries/http/responses/workout-entry.response';

export type StoredWorkoutBatch = {
  entries: (Omit<WorkoutEntryResponse, 'date'> & { date: number | string })[];
};
