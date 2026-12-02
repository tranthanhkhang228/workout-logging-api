import { TableIndex } from 'typeorm';
import { BaseMigration } from '~/libs/typeorm-migration';

export class CreateWorkoutEntry1796222798000 extends BaseMigration {
  async run(): Promise<void> {
    await this.create('WorkoutEntry', (table) => {
      table.primaryUuid('id', { default: 'gen_random_uuid()' });
      table.baseTime();
      table.text('userId');
      table.timestamptz('date');
      table.text('exerciseName');
      table.text('muscleGroup').nullable();
    });
    await this.addConstraints();
  }

  async rollback(): Promise<void> {
    await this.drop('WorkoutEntry');
  }

  private async addConstraints(): Promise<void> {
    await this.addIndexes();
  }

  private async addIndexes(): Promise<void> {
    // PostgreSQL can scan this index backward when filtering on userId.
    await this.queryRunner.createIndex(
      'WorkoutEntry',
      new TableIndex({
        name: 'IDX_WorkoutEntry_userId_date_id',
        columnNames: ['userId', 'date', 'id']
      })
    );

    await this.execute(`
      CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;
      CREATE INDEX "IDX_WorkoutEntry_exercise_lookup"
        ON "WorkoutEntry" ("userId", lower("exerciseName"), date DESC, id DESC);
      CREATE INDEX "IDX_WorkoutEntry_muscleGroup"
        ON "WorkoutEntry" ("userId", lower("muscleGroup"), date DESC, id DESC);
      CREATE INDEX "IDX_WorkoutEntry_exercise_trigram"
        ON "WorkoutEntry" USING gin (lower("exerciseName") public.gin_trgm_ops);
    `);
  }
}
