import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { getDatabaseConfig } from './config/database.config';
import { HealthController } from './health.controller';
import { WorkoutModule } from './workout-entries/workout.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({ ...getDatabaseConfig(), retryAttempts: 1 })
    }),
    WorkoutModule
  ],
  controllers: [HealthController]
})
export class AppModule {}
