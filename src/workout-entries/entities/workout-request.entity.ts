import { Column, Entity } from 'typeorm';
import { BaseEntity } from '~/core/entities/base.entity';
import { StoredWorkoutBatch } from '~/workout-entries/types/stored-workout-batch.type';

@Entity('WorkoutRequest')
export class WorkoutRequestEntity extends BaseEntity {
  @Column({ type: 'text' })
  userId: string;

  @Column({ type: 'text' })
  retryKey: string;

  @Column({ type: 'text' })
  requestHash: string;

  @Column({ type: 'jsonb', nullable: true })
  response: StoredWorkoutBatch | null;
}
