import { EntityManager } from 'typeorm';
import { generateId } from '~/core/helpers/id.helper';
import { BaseRepository, CustomRepository } from '~/libs/typeorm-helper';
import { WorkoutRequestEntity } from '../entities/workout-request.entity';
import { WorkoutBatchResponse } from '../http/responses/workout-batch.response';
import { WorkoutRetry } from '../types/workout-retry.type';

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
      INSERT INTO workout_requests (id, user_id, retry_key, request_hash)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (user_id, retry_key) DO NOTHING
    `,
      [generateId(), userId, key, hash]
    );

    // In READ COMMITTED this statement sees the winning transaction after the insert waits.
    const [retry] = await manager.query<WorkoutRetry[]>(
      `
      SELECT request_hash AS "requestHash", response FROM workout_requests
      WHERE user_id = $1 AND retry_key = $2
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
      UPDATE workout_requests SET response = $3::jsonb, "updatedAt" = now()
      WHERE user_id = $1 AND retry_key = $2
    `,
      [userId, key, JSON.stringify(response)]
    );
  }
}
