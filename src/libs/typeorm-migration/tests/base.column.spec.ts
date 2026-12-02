import { TableColumn } from 'typeorm';
import { BaseColumn } from '~/libs/typeorm-migration/migrations/base.column';

describe('BaseColumn', () => {
  it('applies chainable constraints and options to the TypeORM column', (): void => {
    const column = new BaseColumn(
      new TableColumn({ name: 'externalId', type: 'varchar' })
    );

    expect(
      column
        .length(36)
        .nullable()
        .unique()
        .index()
        .default('guest')
        .comment('Import ID')
    ).toBe(column);
    expect(column.isIndex).toBe(true);
    expect(column.tableColumn).toMatchObject({
      name: 'externalId',
      length: 36,
      isNullable: true,
      isUnique: true,
      default: 'guest',
      comment: 'Import ID'
    });
  });

  it('supports sequential numbers and database-generated timestamps', (): void => {
    const sequence = new BaseColumn(
      new TableColumn({ name: 'sequence', type: 'integer' })
    );
    const timestamp = new BaseColumn(
      new TableColumn({ name: 'recordedAt', type: 'timestamptz' })
    );

    expect(sequence.autoIncrement().tableColumn).toMatchObject({
      isGenerated: true,
      generationStrategy: 'increment'
    });
    expect(timestamp.useCurrent().tableColumn.default).toBe('now()');
  });

  it('records default and explicitly configured foreign key actions', (): void => {
    const column = new BaseColumn(
      new TableColumn({ name: 'workoutId', type: 'uuid' })
    );
    column.foreign('Workout');
    column.foreign('ExternalWorkout', 'externalId', 'RESTRICT', 'NO ACTION');

    expect(column.foreignKeys).toMatchObject([
      {
        columnNames: ['workoutId'],
        referencedTableName: 'Workout',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      },
      {
        columnNames: ['workoutId'],
        referencedTableName: 'ExternalWorkout',
        referencedColumnNames: ['externalId'],
        onDelete: 'RESTRICT',
        onUpdate: 'NO ACTION'
      }
    ]);
  });
});
