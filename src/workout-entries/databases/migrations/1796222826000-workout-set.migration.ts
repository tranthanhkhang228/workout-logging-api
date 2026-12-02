import { TableCheck, TableForeignKey, TableUnique } from 'typeorm';
import { BaseMigration } from '~/libs/typeorm-migration';

export class CreateWorkoutSet1796222826000 extends BaseMigration {
  async run(): Promise<void> {
    await this.create('WorkoutSet', (table) => {
      table.primaryUuid('id', { default: 'gen_random_uuid()' });
      table.baseTime();
      table.uuid('entryId');
      table.integer('position');
      table.integer('reps');
      table.numeric('weight');
      table.text('unit');
      table.numeric('weightKg');
    });
    await this.addConstraints();
  }

  async rollback(): Promise<void> {
    await this.drop('WorkoutSet');
  }

  private async addConstraints(): Promise<void> {
    await this.addForeignKeys();
    await this.addUniqueKeys();
    await this.addChecks();
  }

  private async addForeignKeys(): Promise<void> {
    await this.queryRunner.createForeignKeys('WorkoutSet', [
      new TableForeignKey({
        name: 'FK_WorkoutSet_entryId_WorkoutEntry',
        columnNames: ['entryId'],
        referencedTableName: 'WorkoutEntry',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE'
      })
    ]);
  }

  private async addUniqueKeys(): Promise<void> {
    await this.queryRunner.createUniqueConstraint(
      'WorkoutSet',
      new TableUnique({
        name: 'UQ_WorkoutSet_entryId_position',
        columnNames: ['entryId', 'position']
      })
    );
  }

  private async addChecks(): Promise<void> {
    await this.queryRunner.createCheckConstraints('WorkoutSet', [
      new TableCheck({ expression: 'position >= 0' }),
      new TableCheck({ expression: 'reps > 0' }),
      new TableCheck({ expression: 'weight >= 0' }),
      new TableCheck({ expression: "unit IN ('kg', 'lb')" }),
      new TableCheck({ expression: '"weightKg" >= 0' })
    ]);
  }
}
