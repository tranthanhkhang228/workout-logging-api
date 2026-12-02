import {
  Body,
  Controller,
  Get,
  Headers,
  Req,
  Post,
  Query
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  getSchemaPath
} from '@nestjs/swagger';
import type { Request } from 'express';
import { ApiPublicController } from '~/libs/swagger-helper/decorators/api-public-controller.decorator';
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE
} from '~/workout-entries/constants/workout.constant';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';
import { WorkoutAssertionService } from '~/workout-entries/services/workout.assertion.service';
import { WorkoutService } from '~/workout-entries/services/workout.service';
import {
  historySchema,
  loggingSchema,
  recordsSchema,
  retryKeySchema,
  userIdSchema
} from '~/workout-entries/http/dto/workout.dto';
import {
  LoggingBatchDto,
  LoggingEntryDto
} from '~/workout-entries/http/dto/workout-log.openapi.dto';
import { PersonalRecordsResponse } from '~/workout-entries/http/responses/personal-records.response';
import { WorkoutBatchResponse } from '~/workout-entries/http/responses/workout-batch.response';
import { WorkoutHistoryResponse } from '~/workout-entries/http/responses/workout-history.response';

@ApiTags('Workout logging')
@ApiPublicController<WorkoutController>()
@ApiExtraModels(LoggingEntryDto, LoggingBatchDto)
@ApiParam({ name: 'userId', type: String, description: 'Client identifier' })
@ApiBadRequestResponse({
  description: 'Invalid request fields or date bounds.'
})
@Controller('users/:userId')
export class WorkoutController {
  constructor(
    private readonly workouts: WorkoutService,
    private readonly assertions: WorkoutAssertionService
  ) {}

  @Post('workout-entries')
  @ApiOperation({ summary: 'Log one exercise or an atomic batch' })
  @ApiBody({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(LoggingEntryDto) },
        { $ref: getSchemaPath(LoggingBatchDto) }
      ]
    }
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Retry token scoped to the client.'
  })
  @ApiCreatedResponse({ type: WorkoutBatchResponse })
  @ApiConflictResponse({
    description: 'The retry key was used for a different payload.'
  })
  log(
    @Req() request: Request,
    @Body() body: unknown,
    @Headers('idempotency-key') key?: string
  ): Promise<WorkoutBatchResponse> {
    return this.workouts.log(
      this.assertions.parse(userIdSchema, request.params.userId),
      this.assertions.parse(loggingSchema, body),
      this.assertions.parse(retryKeySchema, key)
    );
  }

  @Get('workout-entries')
  @ApiOperation({ summary: 'List workout history from newest to oldest' })
  @ApiQuery({
    name: 'exerciseName',
    required: false,
    description: 'Literal case-insensitive substring.'
  })
  @ApiQuery({
    name: 'muscleGroup',
    required: false,
    description: 'Exact case-insensitive muscle group.'
  })
  @ApiQuery({
    name: 'from',
    required: false,
    schema: { type: 'string', format: 'date-time' },
    description: 'Inclusive lower bound.'
  })
  @ApiQuery({
    name: 'to',
    required: false,
    schema: { type: 'string', format: 'date-time' },
    description: 'Exclusive upper bound.'
  })
  @ApiQuery({ name: 'unit', required: false, enum: WeightUnitEnum })
  @ApiQuery({
    name: 'limit',
    required: false,
    schema: {
      type: 'integer',
      minimum: 1,
      maximum: MAX_PAGE_SIZE,
      default: DEFAULT_PAGE_SIZE
    }
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    description: 'Next-page cursor from the same filters.'
  })
  @ApiOkResponse({ type: WorkoutHistoryResponse })
  history(
    @Req() request: Request,
    @Query() query: unknown
  ): Promise<WorkoutHistoryResponse> {
    return this.workouts.history(
      this.assertions.parse(userIdSchema, request.params.userId),
      this.assertions.parse(historySchema, query)
    );
  }

  @Get('personal-records')
  @ApiOperation({
    summary: 'Get personal records and optionally compare a second period'
  })
  @ApiQuery({
    name: 'exerciseName',
    required: true,
    description: 'Exact case-insensitive exercise name.'
  })
  @ApiQuery({
    name: 'from',
    required: false,
    schema: { type: 'string', format: 'date-time' },
    description: 'Inclusive primary lower bound.'
  })
  @ApiQuery({
    name: 'to',
    required: false,
    schema: { type: 'string', format: 'date-time' },
    description: 'Exclusive primary upper bound.'
  })
  @ApiQuery({
    name: 'compareFrom',
    required: false,
    schema: { type: 'string', format: 'date-time' },
    description: 'Inclusive comparison lower bound. Requires compareTo.'
  })
  @ApiQuery({
    name: 'compareTo',
    required: false,
    schema: { type: 'string', format: 'date-time' },
    description: 'Exclusive comparison upper bound. Requires compareFrom.'
  })
  @ApiQuery({
    name: 'unit',
    required: false,
    enum: WeightUnitEnum,
    description: 'Defaults to kg.'
  })
  @ApiOkResponse({ type: PersonalRecordsResponse })
  records(
    @Req() request: Request,
    @Query() query: unknown
  ): Promise<PersonalRecordsResponse> {
    return this.workouts.records(
      this.assertions.parse(userIdSchema, request.params.userId),
      this.assertions.parse(recordsSchema, query)
    );
  }
}
