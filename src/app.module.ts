import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { getDatabaseConfig } from './config/database.config';
import { HealthController } from './health.controller';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({ ...getDatabaseConfig(), retryAttempts: 1 })
    })
  ],
  controllers: [HealthController]
})
export class AppModule {}
