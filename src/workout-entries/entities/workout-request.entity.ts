import { Column, Entity } from 'typeorm';
import { BaseEntity } from '~/core/entities/base.entity';
import { WorkoutBatchResponse } from '~/workout-entries/http/responses/workout-batch.response';

@Entity('WorkoutRequest')
export class WorkoutRequestEntity extends BaseEntity {
  @Column({ type: 'text' })
  userId: string;

  @Column({ type: 'text' })
  retryKey: string;

  @Column({ type: 'text' })
  requestHash: string;

  @Column({ type: 'jsonb', nullable: true })
  response: WorkoutBatchResponse | null;
}
