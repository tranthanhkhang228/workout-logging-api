import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule, TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import { DataSource, DataSourceOptions } from 'typeorm';
import { setDataSource } from './helpers/data-source.helper';
import { createCustomRepositoryProvider } from './providers/custom-repository.provider';
import { TypeOrmHelperFeatureOption } from './types/typeorm-helper-feature-option.type';

@Module({})
export class TypeOrmHelperModule {
  public static readonly forRootAsync = (
    option: TypeOrmModuleAsyncOptions
  ): DynamicModule => {
    const typeOrmModule = TypeOrmModule.forRootAsync({
      ...option,
      dataSourceFactory: async (dataSourceOption) => {
        if (option.dataSourceFactory) {
          const dataSource = await option.dataSourceFactory(dataSourceOption);
          return setDataSource(dataSource);
        }

        const dataSource = new DataSource(
          dataSourceOption as DataSourceOptions
        );
        await dataSource.initialize();
        return setDataSource(dataSource);
      }
    });

    return {
      module: TypeOrmHelperModule,
      imports: [typeOrmModule],
      exports: [typeOrmModule]
    };
  };

  public static readonly forFeature = (
    option: TypeOrmHelperFeatureOption
  ): DynamicModule => {
    const entities = option.entities ?? [];
    const repositories = option.repositories ?? [];
    const repositoryProviders = repositories.map(
      createCustomRepositoryProvider
    );
    const featureModule =
      entities.length > 0 ? [TypeOrmModule.forFeature(entities)] : [];

    return {
      module: TypeOrmHelperModule,
      imports: featureModule,
      providers: repositoryProviders,
      exports: [...featureModule, ...repositoryProviders]
    };
  };
}
