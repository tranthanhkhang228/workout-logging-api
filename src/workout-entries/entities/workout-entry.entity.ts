import { Column, Entity, OneToMany } from 'typeorm';
import { TimestampTransformer } from '~/core/transformers/timestamp.transformer';
import { BaseEntity } from '~/core/entities/base.entity';
import { WorkoutSetEntity } from '~/workout-entries/entities/workout-set.entity';

@Entity('WorkoutEntry')
export class WorkoutEntryEntity extends BaseEntity {
  @Column({ type: 'text' })
  userId: string;

  @Column({ type: 'timestamptz', transformer: new TimestampTransformer() })
  date: number;

  @Column({ type: 'text' })
  exerciseName: string;

  @Column({ type: 'text', nullable: true })
  muscleGroup: string | null;

  @OneToMany(() => WorkoutSetEntity, (set) => set.entry)
  sets: WorkoutSetEntity[];
}
