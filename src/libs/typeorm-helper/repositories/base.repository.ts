import { NotFoundException } from '@nestjs/common';
import {
  DeepPartial,
  EntityNotFoundError,
  FindManyOptions,
  FindOneOptions,
  FindOptionsWhere,
  Repository,
  SelectQueryBuilder,
  Repository as TypeOrmRepository
} from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';

export class BaseRepository<
  Entity extends object
> extends TypeOrmRepository<Entity> {
  override async find(options?: FindManyOptions<Entity>): Promise<Entity[]> {
    return this.useTransactionIfExist((repository) => repository.find(options));
  }

  override async findOne(
    options: FindOneOptions<Entity>
  ): Promise<Entity | null> {
    return this.useTransactionIfExist((repository) =>
      repository.findOne(options)
    );
  }

  override async findOneBy(
    where: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[]
  ): Promise<Entity | null> {
    return this.useTransactionIfExist((repository) =>
      repository.findOneBy(where)
    );
  }

  override async findOneOrFail(
    options: FindOneOptions<Entity>
  ): Promise<Entity> {
    const entity = await this.findOne(options);
    if (!entity) {
      throw new EntityNotFoundError(this.target, options);
    }
    return entity;
  }

  override async findOneByOrFail(
    where: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[]
  ): Promise<Entity> {
    const entity = await this.findOneBy(where);
    if (!entity) {
      throw new EntityNotFoundError(this.target, where);
    }
    return entity;
  }

  async findById(id: string): Promise<Entity | null> {
    return this.useTransactionIfExist((repository) =>
      repository.findOneBy({ id } as unknown as FindOptionsWhere<Entity>)
    );
  }

  async findByIdOrFail(id: string): Promise<Entity> {
    const entity = await this.findById(id);

    if (!entity) {
      throw new NotFoundException(this.notFoundMessageKey);
    }

    return entity;
  }

  protected get notFoundMessageKey(): string {
    const target = this.target as { name?: string } | string;
    const entityName = (
      typeof target === 'string' ? target : (target.name ?? '')
    ).replace(/Entity$/, '');
    const snakeCaseName = entityName
      .replaceAll(/([a-z0-9])([A-Z])/g, '$1_$2')
      .toLowerCase();

    return `${snakeCaseName}_not_found`;
  }

  override async exists(options?: FindManyOptions<Entity>): Promise<boolean> {
    return this.useTransactionIfExist((repository) =>
      repository.exists(options)
    );
  }

  override async count(options?: FindManyOptions<Entity>): Promise<number> {
    return this.useTransactionIfExist((repository) =>
      repository.count(options)
    );
  }

  override save<T extends DeepPartial<Entity>>(
    entities: T[]
  ): Promise<Array<T & Entity>>;
  override save<T extends DeepPartial<Entity>>(entity: T): Promise<T & Entity>;
  override save<T extends DeepPartial<Entity>>(
    entityOrEntities: T | T[]
  ): Promise<(T & Entity) | Array<T & Entity>> {
    return this.useTransactionIfExist((repository) => {
      return repository.save(entityOrEntities as never);
    }) as Promise<(T & Entity) | Array<T & Entity>>;
  }

  override async update(
    criteria:
      | string
      | string[]
      | number
      | number[]
      | Date
      | Date[]
      | FindOptionsWhere<Entity>,
    partialEntity: QueryDeepPartialEntity<Entity>
  ) {
    return this.useTransactionIfExist((repository) => {
      return repository.update(criteria as never, partialEntity);
    });
  }

  /** Use the manager bound to this repository, including transaction managers. */
  protected async useTransactionIfExist<Value>(
    callback: (repository: Repository<Entity>) => Promise<Value>
  ): Promise<Value> {
    return callback(this.manager.getRepository(this.target));
  }

  protected async useQueryBuilderWithTransactionIfExist<Value>(
    alias: string,
    callback: (queryBuilder: SelectQueryBuilder<Entity>) => Promise<Value>
  ): Promise<Value> {
    return this.useTransactionIfExist((repository) =>
      callback(repository.createQueryBuilder(alias))
    );
  }
}
