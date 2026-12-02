import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../core/entities/base.entity';
import { WorkoutBatchResponse } from '../http/responses/workout-batch.response';

@Entity('workout_requests')
export class WorkoutRequestEntity extends BaseEntity {
  @Column({ name: 'user_id', type: 'text' })
  userId: string;

  @Column({ name: 'retry_key', type: 'text' })
  retryKey: string;

  @Column({ name: 'request_hash', type: 'text' })
  requestHash: string;

  @Column({ type: 'jsonb', nullable: true })
  response: WorkoutBatchResponse | null;
}
