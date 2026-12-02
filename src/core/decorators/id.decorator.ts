import {
  BadRequestException,
  Param,
  ParseUUIDPipe,
  ParseUUIDPipeOptions
} from '@nestjs/common';

export const ParamId = (
  paramName: string,
  options?: ParseUUIDPipeOptions
): ParameterDecorator =>
  Param(
    paramName,
    new ParseUUIDPipe({
      ...options,
      exceptionFactory: () =>
        new BadRequestException({ key: 'id_param_must_be_uuid' })
    })
  );

export const Id = (options?: ParseUUIDPipeOptions): ParameterDecorator =>
  ParamId('id', options);
