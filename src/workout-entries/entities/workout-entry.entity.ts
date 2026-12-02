import { Column, Entity } from 'typeorm';
import { BaseEntity } from '~/core/entities/base.entity';

@Entity('WorkoutEntry')
export class WorkoutEntryEntity extends BaseEntity {
  @Column({ type: 'text' })
  userId: string;

  @Column({ type: 'timestamptz' })
  date: Date;

  @Column({ type: 'text' })
  exerciseName: string;

  @Column({ type: 'text', nullable: true })
  muscleGroup: string | null;
}
