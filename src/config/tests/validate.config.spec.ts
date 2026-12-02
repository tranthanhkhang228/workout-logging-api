import { ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsString, Min, ValidateNested } from 'class-validator';
import { validateConfig } from '~/config/validate.config';

class SetInput {
  @Min(1, { message: 'Reps Must Be Positive' })
  @IsInt({ message: 'Reps Must Be An Integer' })
  reps!: number;
}

class WorkoutInput {
  @IsString({ message: 'Exercise Name Required' })
  exerciseName!: string;

  @ValidateNested({ each: true })
  @Type(() => SetInput)
  sets!: SetInput[];
}

const metadata: ArgumentMetadata = { type: 'body', metatype: WorkoutInput };

describe('validateConfig', () => {
  it('transforms an accepted payload and its nested DTOs', async () => {
    const result: unknown = await validateConfig.transform(
      { exerciseName: 'Bench Press', sets: [{ reps: 5 }] },
      metadata
    );
    expect(result).toBeInstanceOf(WorkoutInput);
    expect(result).toMatchObject({
      exerciseName: 'Bench Press',
      sets: [expect.any(SetInput)]
    });
  });

  it('rejects additional properties instead of silently removing them', async () => {
    await expect(
      validateConfig.transform(
        { exerciseName: 'Bench Press', sets: [], unexpected: true },
        metadata
      )
    ).rejects.toMatchObject({
      response: {
        statusCode: 400,
        error: 'Bad Request',
        message: ['property_unexpected_should_not_exist']
      }
    });
  });

  it('returns the first failed validator on a property in the single-error response', async () => {
    await expect(
      validateConfig.transform(
        { exerciseName: 'Bench Press', sets: [{ reps: 'invalid' }] },
        metadata
      )
    ).rejects.toMatchObject({
      response: {
        statusCode: 400,
        error: 'Bad Request',
        message: ['sets_0_reps_must_be_an_integer']
      }
    });
  });

  it('returns snake-case message keys and full property paths for multiple errors', async () => {
    await expect(
      validateConfig.transform({ sets: [{ reps: 0 }, { reps: -1 }] }, metadata)
    ).rejects.toMatchObject({
      response: {
        statusCode: 400,
        error: 'Bad Request',
        messages: [
          { key: 'exercise_name_required', property: 'exerciseName' },
          { key: 'reps_must_be_positive', property: 'sets.0.reps' },
          { key: 'reps_must_be_positive', property: 'sets.1.reps' }
        ]
      }
    });
  });

  it('rejects payloads with no recognized class-validator metadata', async () => {
    class UnknownInput {}

    await expect(
      validateConfig.transform({}, { type: 'body', metatype: UnknownInput })
    ).rejects.toMatchObject({
      response: {
        statusCode: 400,
        error: 'Bad Request',
        message: ['an_unknown_value_was_passed_to_the_validate_function']
      }
    });
  });

  it('retains Nest error handling when invoked without reported validation errors', () => {
    const exception = validateConfig.createExceptionFactory()();
    expect(exception).toBeInstanceOf(BadRequestException);
    expect(exception).toMatchObject({
      response: { statusCode: 400, error: 'Bad Request', message: [] }
    });
  });
});
