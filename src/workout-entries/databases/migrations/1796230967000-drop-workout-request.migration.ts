import { BaseMigration } from '~/libs/typeorm-migration';
import { CreateWorkoutRequest1796222891000 } from './1796222891000-workout-request.migration';

export class DropWorkoutRequest1796230967000 extends BaseMigration {
  async run(): Promise<void> {
    await this.drop('WorkoutRequest');
  }

  async rollback(): Promise<void> {
    await new CreateWorkoutRequest1796222891000().up(this.queryRunner);
  }
}
