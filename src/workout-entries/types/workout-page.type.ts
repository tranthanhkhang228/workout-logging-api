import { WorkoutEntryResponse } from '~/workout-entries/http/responses/workout-entry.response';
import { WorkoutCursor } from './workout-cursor.type';

export type WorkoutPage = {
  entries: WorkoutEntryResponse[];
  nextAnchor?: Pick<WorkoutCursor, 'date' | 'id'>;
};
