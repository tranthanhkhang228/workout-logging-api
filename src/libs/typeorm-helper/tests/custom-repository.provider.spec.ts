import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CustomRepository } from '~/libs/typeorm-helper/decorators/custom-repository.decorator';
import { createCustomRepositoryProvider } from '~/libs/typeorm-helper/providers/custom-repository.provider';
import { BaseRepository } from '~/libs/typeorm-helper/repositories/base.repository';

class WorkoutEntity {
  id = '';
}

@CustomRepository(WorkoutEntity)
class WorkoutRepository extends BaseRepository<WorkoutEntity> {}

describe('createCustomRepositoryProvider', () => {
  it('injects the custom class with the same entity target, manager, and runner as TypeORM', async (): Promise<void> => {
    const dataSource = new DataSource({ type: 'postgres' });
    const queryRunner = dataSource.createQueryRunner();
    const original = queryRunner.manager.getRepository(WorkoutEntity);
    jest.spyOn(dataSource, 'getRepository').mockReturnValue(original);

    const module = await Test.createTestingModule({
      providers: [
        createCustomRepositoryProvider(WorkoutRepository),
        { provide: getDataSourceToken(), useValue: dataSource }
      ]
    }).compile();

    try {
      const custom = module.get(WorkoutRepository);
      expect(custom).toBeInstanceOf(WorkoutRepository);
      expect(custom.target).toBe(WorkoutEntity);
      expect(custom.manager).toBe(original.manager);
      expect(custom.queryRunner).toBe(queryRunner);
    } finally {
      await module.close();
    }
  });
});
