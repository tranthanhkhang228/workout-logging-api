import { Provider } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { getCustomRepositoryEntity } from '../decorators/custom-repository.decorator';
import { CustomRepositoryType } from '../types/custom-repository.type';

export const createCustomRepositoryProvider = (
  repositoryClass: CustomRepositoryType
): Provider => ({
  provide: repositoryClass,
  inject: [getDataSourceToken()],
  useFactory: (dataSource: DataSource) => {
    const entity = getCustomRepositoryEntity(repositoryClass);
    const repository = dataSource.getRepository(entity);

    return new repositoryClass(
      repository.target,
      repository.manager,
      repository.queryRunner
    );
  }
});
