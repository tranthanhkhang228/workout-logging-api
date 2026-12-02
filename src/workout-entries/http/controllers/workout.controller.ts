import { Body, Controller, Get, Headers, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags
} from '@nestjs/swagger';
import { Id } from '~/core/decorators/id.decorator';
import { ApiPublicController } from '~/libs/swagger-helper/decorators/api-public-controller.decorator';
import { MAX_IDEMPOTENCY_KEY_LENGTH } from '~/workout-entries/constants/workout.constant';
import { HistoryQuery } from '~/workout-entries/http/dto/history.query';
import { LoggingBatchDto } from '~/workout-entries/http/dto/logging-batch.dto';
import { RecordsQuery } from '~/workout-entries/http/dto/records.query';
import { PersonalRecordsResponse } from '~/workout-entries/http/responses/personal-records.response';
import { WorkoutBatchResponse } from '~/workout-entries/http/responses/workout-batch.response';
import { WorkoutHistoryResponse } from '~/workout-entries/http/responses/workout-history.response';
import { WorkoutAssertionService } from '~/workout-entries/services/workout.assertion.service';
import { WorkoutService } from '~/workout-entries/services/workout.service';

@ApiTags('Workout logging')
@ApiPublicController<WorkoutController>()
@ApiBadRequestResponse({
  description: 'Invalid request fields or date bounds.'
})
@Controller('users/:id')
export class WorkoutController {
  constructor(
    private readonly workouts: WorkoutService,
    private readonly assertions: WorkoutAssertionService
  ) {}

  @Post('workout-entries')
  @ApiOperation({ summary: 'Log a batch of exercises atomically' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Retry token scoped to the client.',
    schema: { type: 'string', maxLength: MAX_IDEMPOTENCY_KEY_LENGTH }
  })
  @ApiCreatedResponse({ type: WorkoutBatchResponse })
  @ApiConflictResponse({
    description: 'The retry key was used for a different payload.'
  })
  log(
    @Id() id: string,
    @Body() batch: LoggingBatchDto,
    @Headers('idempotency-key') key?: string
  ): Promise<WorkoutBatchResponse> {
    return this.workouts.log(
      id,
      batch.entries,
      this.assertions.readRetryKey(key)
    );
  }

  @Get('workout-entries')
  @ApiOperation({ summary: 'List workout history from newest to oldest' })
  @ApiOkResponse({ type: WorkoutHistoryResponse })
  history(
    @Id() id: string,
    @Query() query: HistoryQuery
  ): Promise<WorkoutHistoryResponse> {
    return this.workouts.history(id, query);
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
