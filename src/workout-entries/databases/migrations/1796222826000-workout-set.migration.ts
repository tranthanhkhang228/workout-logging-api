import { BaseMigration } from '../../../libs/typeorm-migration';

export class CreateWorkoutSet1796222826000 extends BaseMigration {
  async run(): Promise<void> {
    await this.execute(`
      CREATE TABLE workout_sets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        entry_id uuid NOT NULL,
        position integer NOT NULL CHECK (position >= 0),
        reps integer NOT NULL CHECK (reps > 0),
        weight numeric NOT NULL CHECK (weight >= 0),
        unit text NOT NULL CHECK (unit IN ('kg', 'lb')),
        weight_kg numeric NOT NULL CHECK (weight_kg >= 0),
        CONSTRAINT "FK_workout_sets_entry_id_workout_entries"
          FOREIGN KEY (entry_id) REFERENCES workout_entries (id) ON DELETE CASCADE,
        CONSTRAINT "UQ_workout_sets_entry_id_position" UNIQUE (entry_id, position)
      );
    `);
  }

  async rollback(): Promise<void> {
    await this.drop('workout_sets');
  }
}
