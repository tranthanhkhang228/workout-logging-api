import { BaseMigration } from '../../../libs/typeorm-migration';

export class CreateWorkoutEntry1796222798000 extends BaseMigration {
  async run(): Promise<void> {
    await this.execute(`
      CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;
      CREATE TABLE workout_entries (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        user_id text NOT NULL,
        date timestamptz NOT NULL,
        exercise_name text NOT NULL,
        muscle_group text
      );
      CREATE INDEX "IDX_workout_entries_user_id_date_id"
        ON workout_entries (user_id, date DESC, id DESC);
      CREATE INDEX "IDX_workout_entries_exercise_lookup"
        ON workout_entries (user_id, lower(exercise_name), date DESC, id DESC);
      CREATE INDEX "IDX_workout_entries_muscle_group"
        ON workout_entries (user_id, lower(muscle_group), date DESC, id DESC);
      CREATE INDEX "IDX_workout_entries_exercise_trigram"
        ON workout_entries USING gin (lower(exercise_name) public.gin_trgm_ops);
    `);
  }

  async rollback(): Promise<void> {
    await this.drop('workout_entries');
  }
}
