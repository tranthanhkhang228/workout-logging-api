import { BaseEntity as AbstractEntity } from '~/libs/typeorm-helper';
import {
  CreateDateColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn
} from 'typeorm';
import { TimestampTransformer } from '~/core/transformers/timestamp.transformer';

export abstract class BaseEntity extends AbstractEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({
    type: 'timestamptz',
    transformer: new TimestampTransformer()
  })
  createdAt: number;

  @UpdateDateColumn({
    type: 'timestamptz',
    transformer: new TimestampTransformer()
  })
  updatedAt: number;
}
