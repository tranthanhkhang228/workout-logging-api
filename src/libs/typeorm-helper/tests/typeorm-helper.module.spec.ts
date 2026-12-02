import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSource, DataSourceOptions } from 'typeorm';
import { CustomRepository } from '~/libs/typeorm-helper/decorators/custom-repository.decorator';
import {
  clearDataSource,
  getDataSource
} from '~/libs/typeorm-helper/helpers/data-source.helper';
import { BaseRepository } from '~/libs/typeorm-helper/repositories/base.repository';
import { TypeOrmHelperModule } from '~/libs/typeorm-helper/typeorm-helper.module';

class WorkoutEntity {
  id = '';
}

@CustomRepository(WorkoutEntity)
class WorkoutRepository extends BaseRepository<WorkoutEntity> {}

describe('TypeOrmHelperModule', () => {
  const options: DataSourceOptions = { type: 'postgres' };

  afterEach((): void => {
    jest.restoreAllMocks();
    clearDataSource();
  });

  it('registers the custom data source factory result', async (): Promise<void> => {
    const source = new DataSource({ type: 'postgres' });
    const factory = jest.fn().mockResolvedValue(source);
    const configure = jest.spyOn(TypeOrmModule, 'forRootAsync');
    const module = TypeOrmHelperModule.forRootAsync({
      useFactory: (): TypeOrmModuleOptions => options,
      dataSourceFactory: factory
    });

    await expect(
      configure.mock.calls[0][0].dataSourceFactory?.(options)
    ).resolves.toBe(source);
    expect(getDataSource()).toBe(source);
    expect(factory).toHaveBeenCalledWith(options);
    expect(module.imports).toHaveLength(1);
    expect(module.exports).toEqual(module.imports);
  });

  it('initializes and registers a TypeORM data source when no custom factory is supplied', async (): Promise<void> => {
    const configure = jest.spyOn(TypeOrmModule, 'forRootAsync');
    const initialize = jest
      .spyOn(DataSource.prototype, 'initialize')
      .mockImplementation(function (this: DataSource): Promise<DataSource> {
        return Promise.resolve(this);
      });
    TypeOrmHelperModule.forRootAsync({
      useFactory: (): TypeOrmModuleOptions => options
    });

    const source =
      await configure.mock.calls[0][0].dataSourceFactory?.(options);

    expect(source).toBeInstanceOf(DataSource);
    expect(source?.options).toEqual(options);
    expect(initialize).toHaveBeenCalledTimes(1);
    expect(getDataSource()).toBe(source);
  });

  it('exports TypeORM entity registrations and custom repository providers', (): void => {
    const feature = jest.spyOn(TypeOrmModule, 'forFeature');
    const module = TypeOrmHelperModule.forFeature({
      entities: [WorkoutEntity],
      repositories: [WorkoutRepository]
    });

    expect(feature).toHaveBeenCalledWith([WorkoutEntity]);
    expect(module.imports).toHaveLength(1);
    expect(module.providers).toEqual([
      expect.objectContaining({ provide: WorkoutRepository })
    ]);
    expect(module.exports).toEqual([
      ...(module.imports ?? []),
      ...(module.providers ?? [])
    ]);
  });

  it('allows a feature without entity or custom repository registrations', (): void => {
    const module = TypeOrmHelperModule.forFeature({});

    expect(module.imports).toEqual([]);
    expect(module.providers).toEqual([]);
    expect(module.exports).toEqual([]);
  });
});
