import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '~/core/entities/base.entity';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';
import { WorkoutEntryEntity } from './workout-entry.entity';

@Entity('WorkoutSet')
export class WorkoutSetEntity extends BaseEntity {
  @Column({ type: 'uuid' })
  entryId: string;

  @ManyToOne(() => WorkoutEntryEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'entryId',
    foreignKeyConstraintName: 'FK_WorkoutSet_entryId_WorkoutEntry'
  })
  entry: WorkoutEntryEntity;

  @Column({ type: 'integer' })
  position: number;

  @Column({ type: 'integer' })
  reps: number;

  @Column({ type: 'numeric' })
  weight: string;

  @Column({ type: 'text' })
  unit: WeightUnitEnum;

  @Column({ type: 'numeric' })
  weightKg: string;
}
