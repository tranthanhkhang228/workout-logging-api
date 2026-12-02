import {
  BadRequestException,
  HttpStatus,
  ValidationError,
  ValidationPipe
} from '@nestjs/common';
import { snakeCase } from 'lodash';

const collectMessages = (
  error: ValidationError,
  parent = ''
): { key: string; property: string }[] => {
  const property = [parent, error.property].filter(Boolean).join('.');
  const children = (error.children ?? []).flatMap((child) =>
    collectMessages(child, property)
  );
  const messages = Object.values(error.constraints ?? {}).map((message) => ({
    key: snakeCase(message),
    property
  }));
  return [...children, ...messages];
};

class SnakeCaseValidationPipe extends ValidationPipe {
  override createExceptionFactory(): (errors?: ValidationError[]) => unknown {
    const defaultFactory = super.createExceptionFactory();

    return (errors = []): unknown => {
      const messages = errors.flatMap((error) => collectMessages(error));
      if (messages.length < 2) return defaultFactory(errors);

      return new BadRequestException({
        statusCode: HttpStatus.BAD_REQUEST,
        error: 'Bad Request',
        messages
      });
    };
  }

  protected override flattenValidationErrors(
    errors: ValidationError[]
  ): string[] {
    return super.flattenValidationErrors(errors).map(snakeCase);
  }
}

export const validateConfig = new SnakeCaseValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  forbidUnknownValues: true,
  stopAtFirstError: true
});
