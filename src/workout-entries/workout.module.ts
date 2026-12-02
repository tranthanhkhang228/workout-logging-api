import { Module } from '@nestjs/common';
import { TypeOrmHelperModule } from '~/libs/typeorm-helper';
import { WorkoutEntryEntity } from './entities/workout-entry.entity';
import { WorkoutRequestEntity } from './entities/workout-request.entity';
import { WorkoutSetEntity } from './entities/workout-set.entity';
import { WorkoutController } from './http/controllers/workout.controller';
import { PersonalRecordRepository } from './repositories/personal-record.repository';
import { WorkoutEntryRepository } from './repositories/workout-entry.repository';
import { WorkoutRequestRepository } from './repositories/workout-request.repository';
import { WorkoutAssertionService } from './services/workout.assertion.service';
import { WorkoutService } from './services/workout.service';
import { WorkoutServiceHelper } from './services/workout.service.helper';

@Module({
  imports: [
    TypeOrmHelperModule.forFeature({
      entities: [WorkoutEntryEntity, WorkoutSetEntity, WorkoutRequestEntity],
      repositories: [
        WorkoutEntryRepository,
        PersonalRecordRepository,
        WorkoutRequestRepository
      ]
    })
  ],
  controllers: [WorkoutController],
  providers: [WorkoutService, WorkoutAssertionService, WorkoutServiceHelper]
})
export class WorkoutModule {}
