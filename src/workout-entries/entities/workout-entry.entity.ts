import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../core/entities/base.entity';

@Entity('workout_entries')
export class WorkoutEntryEntity extends BaseEntity {
  @Column({ name: 'user_id', type: 'text' })
  userId: string;

  @Column({ type: 'timestamptz' })
  date: Date;

  @Column({ name: 'exercise_name', type: 'text' })
  exerciseName: string;

  @Column({ name: 'muscle_group', type: 'text', nullable: true })
  muscleGroup: string | null;
}
