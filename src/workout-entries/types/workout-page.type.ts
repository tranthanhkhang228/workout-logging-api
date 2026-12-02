import { WorkoutEntryEntity } from '~/workout-entries/entities/workout-entry.entity';

export type WorkoutPage = {
  items: WorkoutEntryEntity[];
  nextCursor: string | null;
};
