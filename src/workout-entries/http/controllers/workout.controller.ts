import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags
} from '@nestjs/swagger';
import {
  CursorPagination,
  type CursorPaginationParams
} from '~/core/decorators/cursor-pagination.decorator';
import { Id } from '~/core/decorators/id.decorator';
import { Timezone } from '~/core/decorators/timezone.decorator';
import { ApiPublicController } from '~/libs/swagger-helper/decorators/api-public-controller.decorator';
import { HistoryQuery } from '~/workout-entries/http/dto/history.query';
import { LoggingBatchDto } from '~/workout-entries/http/dto/logging-batch.dto';
import { RecordsQuery } from '~/workout-entries/http/dto/records.query';
import { PersonalRecordsResponse } from '~/workout-entries/http/responses/personal-records.response';
import { WorkoutBatchResponse } from '~/workout-entries/http/responses/workout-batch.response';
import { WorkoutHistoryResponse } from '~/workout-entries/http/responses/workout-history.response';
import { WorkoutService } from '~/workout-entries/services/workout.service';

@ApiTags('Workout logging')
@ApiPublicController<WorkoutController>()
@ApiBadRequestResponse({
  description: 'Invalid request fields or date bounds.'
})
@Controller('users/:id')
export class WorkoutController {
  constructor(private readonly workouts: WorkoutService) {}

  @Post('workout-entries')
  @ApiOperation({ summary: 'Log a batch of exercises atomically' })
  @ApiHeader({
    name: 'Timezone',
    required: true,
    description: 'IANA timezone for the workout calendar date.',
    schema: { type: 'string', example: 'Asia/Bangkok' }
  })
  @ApiCreatedResponse({ type: WorkoutBatchResponse })
  @ApiConflictResponse({
    description: 'Another workout write is in progress for this user and date.'
  })
  log(
    @Id() id: string,
    @Body() batch: LoggingBatchDto,
    @Timezone() timezone: string
  ): Promise<WorkoutBatchResponse> {
    return this.workouts.log(id, batch, timezone);
  }

  @Get('workout-entries')
  @ApiOperation({ summary: 'List workout history from newest to oldest' })
  @ApiOkResponse({ type: WorkoutHistoryResponse })
  history(
    @Id() id: string,
    @Query() query: HistoryQuery,
    @CursorPagination() pagination: CursorPaginationParams
  ): Promise<WorkoutHistoryResponse> {
    return this.workouts.history(id, query, pagination);
  }

  @Get('personal-records')
  @ApiOperation({
    summary: 'Get personal records and optionally compare a second period'
  })
  @ApiOkResponse({ type: PersonalRecordsResponse })
  records(
    @Id() id: string,
    @Query() query: RecordsQuery
  ): Promise<PersonalRecordsResponse> {
    return this.workouts.records(id, query);
  }
}
