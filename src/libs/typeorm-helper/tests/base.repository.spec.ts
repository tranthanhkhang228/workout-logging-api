import { NotFoundException } from '@nestjs/common';
import { EntityNotFoundError, type EntityManager } from 'typeorm';
import { BaseRepository } from '~/libs/typeorm-helper/repositories/base.repository';

type WorkoutEntry = { id: string };

class WorkoutEntryRepository extends BaseRepository<WorkoutEntry> {
  list(): Promise<WorkoutEntry[]> {
    return this.useQueryBuilderWithTransactionIfExist('entry', (query) =>
      query.getMany()
    );
  }
}

const createRepository = (
  operations: object,
  target: string | (new () => WorkoutEntry) = 'WorkoutEntryEntity'
): { repository: WorkoutEntryRepository; getRepository: jest.Mock } => {
  const getRepository = jest.fn().mockReturnValue(operations);
  const manager = { getRepository } as unknown as EntityManager;
  return {
    repository: new WorkoutEntryRepository(target, manager),
    getRepository
  };
};

describe('BaseRepository', () => {
  it('uses its bound manager for reads and writes', async () => {
    const entry = { id: 'entry-1' };
    const find = jest.fn().mockResolvedValue([entry]);
    const save = jest.fn().mockResolvedValue(entry);
    const { repository, getRepository } = createRepository({ find, save });

    await expect(repository.find()).resolves.toEqual([entry]);
    await expect(repository.save(entry)).resolves.toEqual(entry);
    expect(getRepository).toHaveBeenCalledTimes(2);
    expect(getRepository).toHaveBeenCalledWith('WorkoutEntryEntity');
    expect(save).toHaveBeenCalledWith(entry);
  });

  it('uses its bound manager for query builders', async () => {
    const entry = { id: 'entry-1' };
    const getMany = jest.fn().mockResolvedValue([entry]);
    const createQueryBuilder = jest.fn().mockReturnValue({ getMany });
    const { repository, getRepository } = createRepository({
      createQueryBuilder
    });

    await expect(repository.list()).resolves.toEqual([entry]);
    expect(getRepository).toHaveBeenCalledWith('WorkoutEntryEntity');
    expect(createQueryBuilder).toHaveBeenCalledWith('entry');
    expect(getMany).toHaveBeenCalled();
  });

  it('looks up IDs and returns null when an entry does not exist', async () => {
    const findOneBy = jest
      .fn()
      .mockResolvedValueOnce({ id: 'entry-1' })
      .mockResolvedValueOnce(null);
    const { repository } = createRepository({ findOneBy });

    await expect(repository.findByIdOrFail('entry-1')).resolves.toEqual({
      id: 'entry-1'
    });
    await expect(repository.findById('missing')).resolves.toBeNull();
    expect(findOneBy).toHaveBeenCalledWith({ id: 'entry-1' });
    expect(findOneBy).toHaveBeenCalledWith({ id: 'missing' });
  });

  it('preserves the default TypeORM errors and derives the application error key from the entity name', async () => {
    class WorkoutSetEntity {
      id = '';
    }
    const findOne = jest.fn().mockResolvedValue(null);
    const findOneBy = jest.fn().mockResolvedValue(null);
    const { repository } = createRepository(
      { findOne, findOneBy },
      WorkoutSetEntity
    );

    await expect(
      repository.findOneOrFail({ where: { id: 'missing' } })
    ).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(
      repository.findOneByOrFail({ id: 'missing' })
    ).rejects.toBeInstanceOf(EntityNotFoundError);
    const result = repository.findByIdOrFail('missing');
    await expect(result).rejects.toBeInstanceOf(NotFoundException);
    await expect(result).rejects.toThrow('workout_set_not_found');
  });

  it('returns entities found by options or criteria', async (): Promise<void> => {
    const entry = { id: 'entry-1' };
    const findOne = jest.fn().mockResolvedValue(entry);
    const findOneBy = jest.fn().mockResolvedValue(entry);
    const { repository } = createRepository({ findOne, findOneBy });
    const criteria = [{ id: 'entry-1' }, { id: 'entry-2' }];
    const options = { where: { id: 'entry-1' } };

    await expect(repository.findOneOrFail(options)).resolves.toBe(entry);
    await expect(repository.findOneByOrFail(criteria)).resolves.toBe(entry);
    expect(findOne).toHaveBeenCalledWith(options);
    expect(findOneBy).toHaveBeenCalledWith(criteria);
  });

  it('passes query options to existence and count checks', async (): Promise<void> => {
    const exists = jest.fn().mockResolvedValue(false);
    const count = jest.fn().mockResolvedValue(3);
    const { repository } = createRepository({ exists, count });
    const options = { where: { id: 'entry-1' } };

    await expect(repository.exists(options)).resolves.toBe(false);
    await expect(repository.count(options)).resolves.toBe(3);
    expect(exists).toHaveBeenCalledWith(options);
    expect(count).toHaveBeenCalledWith(options);
  });

  it('passes the criteria and changed fields to TypeORM updates', async (): Promise<void> => {
    const result = { affected: 2 };
    const update = jest.fn().mockResolvedValue(result);
    const { repository } = createRepository({ update });
    const ids = ['entry-1', 'entry-2'];
    const changes = { id: 'entry-3' };

    await expect(repository.update(ids, changes)).resolves.toBe(result);
    expect(update).toHaveBeenCalledWith(ids, changes);
  });

  it('saves an array in one operation and returns all persisted entries', async (): Promise<void> => {
    const entries = [{ id: 'entry-1' }, { id: 'entry-2' }];
    const save = jest.fn().mockResolvedValue(entries);
    const { repository } = createRepository({ save });

    await expect(repository.save(entries)).resolves.toEqual(entries);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(entries);
  });

  it('derives the application error key when the entity is registered by name', async (): Promise<void> => {
    const findOneBy = jest.fn().mockResolvedValue(null);
    const { repository } = createRepository({ findOneBy });

    await expect(repository.findByIdOrFail('missing')).rejects.toThrow(
      'workout_entry_not_found'
    );
  });
});
