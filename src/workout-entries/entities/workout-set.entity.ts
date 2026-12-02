import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../core/entities/base.entity';
import { WeightUnitEnum } from '../enums/weight-unit.enum';
import { WorkoutEntryEntity } from './workout-entry.entity';

@Entity('workout_sets')
export class WorkoutSetEntity extends BaseEntity {
  @Column({ name: 'entry_id', type: 'uuid' })
  entryId: string;

  @ManyToOne(() => WorkoutEntryEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'entry_id',
    foreignKeyConstraintName: 'FK_workout_sets_entry_id_workout_entries'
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

  @Column({ name: 'weight_kg', type: 'numeric' })
  weightKg: string;
}
