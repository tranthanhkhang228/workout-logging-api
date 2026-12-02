import { TableCheck } from 'typeorm';
import { BaseMigration } from '~/libs/typeorm-migration';

export class DropWorkoutSetUnitCheck1796233761000 extends BaseMigration {
  private readonly legacyExpression = "unit IN ('kg', 'lb')";

  async run(): Promise<void> {
    const legacyName =
      this.queryRunner.connection.namingStrategy.checkConstraintName(
        'WorkoutSet',
        this.legacyExpression
      );
    await this.queryRunner.dropCheckConstraint('WorkoutSet', legacyName);
  }

  async rollback(): Promise<void> {
    await this.queryRunner.createCheckConstraint(
      'WorkoutSet',
      new TableCheck({ expression: this.legacyExpression })
    );
  }
}
