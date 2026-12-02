import { EntityClassOrSchema } from '@nestjs/typeorm/dist/interfaces/entity-class-or-schema.type';
import { CustomRepositoryType } from './custom-repository.type';

export type TypeOrmHelperFeatureOption = {
  entities?: EntityClassOrSchema[];
  repositories?: CustomRepositoryType[];
};
