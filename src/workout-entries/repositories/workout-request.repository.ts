import { EntityManager } from 'typeorm';
import { generateId } from '~/core/helpers/id.helper';
import { BaseRepository, CustomRepository } from '~/libs/typeorm-helper';
import { WorkoutRequestEntity } from '~/workout-entries/entities/workout-request.entity';
import { WorkoutBatchResponse } from '~/workout-entries/http/responses/workout-batch.response';
import { WorkoutRetry } from '~/workout-entries/types/workout-retry.type';

@CustomRepository(WorkoutRequestEntity)
export class WorkoutRequestRepository extends BaseRepository<WorkoutRequestEntity> {
  async claim(
    manager: EntityManager,
    userId: string,
    key: string,
    hash: string
  ): Promise<WorkoutRetry> {
    await manager.query(
      `
      INSERT INTO "WorkoutRequest" (id, "userId", "retryKey", "requestHash")
      VALUES ($1, $2, $3, $4)
      ON CONFLICT ("userId", "retryKey") DO NOTHING
    `,
      [generateId(), userId, key, hash]
    );

    // In READ COMMITTED this statement sees the winning transaction after the insert waits.
    const [retry] = await manager.query<WorkoutRetry[]>(
      `
      SELECT "requestHash", response FROM "WorkoutRequest"
      WHERE "userId" = $1 AND "retryKey" = $2
    `,
      [userId, key]
    );
    return retry;
  }

  async complete(
    manager: EntityManager,
    userId: string,
    key: string,
    response: WorkoutBatchResponse
  ): Promise<void> {
    await manager.query(
      `
      UPDATE "WorkoutRequest" SET response = $3::jsonb, "updatedAt" = now()
      WHERE "userId" = $1 AND "retryKey" = $2
    `,
      [userId, key, JSON.stringify(response)]
    );
  }
}
