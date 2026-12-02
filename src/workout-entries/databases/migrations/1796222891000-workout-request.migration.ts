import { TableUnique } from 'typeorm';
import { BaseMigration } from '~/libs/typeorm-migration';

export class CreateWorkoutRequest1796222891000 extends BaseMigration {
  async run(): Promise<void> {
    await this.create('WorkoutRequest', (table) => {
      table.primaryUuid('id', { default: 'gen_random_uuid()' });
      table.baseTime();
      table.text('userId');
      table.text('retryKey');
      table.text('requestHash');
      table.jsonb('response').nullable();
    });
    await this.addConstraints();
  }

  async rollback(): Promise<void> {
    await this.drop('WorkoutRequest');
  }

  private async addConstraints(): Promise<void> {
    await this.addUniqueKeys();
  }

  private async addUniqueKeys(): Promise<void> {
    await this.queryRunner.createUniqueConstraint(
      'WorkoutRequest',
      new TableUnique({
        name: 'UQ_WorkoutRequest_userId_retryKey',
        columnNames: ['userId', 'retryKey']
      })
    );
  }
}
