import { BaseMigration } from '../../../libs/typeorm-migration';

export class CreateWorkoutRequest1796222891000 extends BaseMigration {
  async run(): Promise<void> {
    await this.execute(`
      CREATE TABLE workout_requests (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        user_id text NOT NULL,
        retry_key text NOT NULL,
        request_hash text NOT NULL,
        response jsonb,
        CONSTRAINT "UQ_workout_requests_user_id_retry_key" UNIQUE (user_id, retry_key)
      );
    `);
  }

  async rollback(): Promise<void> {
    await this.drop('workout_requests');
  }
}
