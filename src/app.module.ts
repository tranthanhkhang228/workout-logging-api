import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { readDatabaseOptions } from './config';
import { HealthController } from './health.controller';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({ ...readDatabaseOptions(), retryAttempts: 1 }),
    }),
  ],
  controllers: [HealthController],
})
export class AppModule {}
