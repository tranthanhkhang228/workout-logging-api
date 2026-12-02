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
});
