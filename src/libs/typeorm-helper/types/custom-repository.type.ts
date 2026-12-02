import { Type } from '@nestjs/common';

export type CustomRepositoryType<RepositoryType = object> =
  Type<RepositoryType>;
