import {
  CustomRepository,
  getCustomRepositoryEntity
} from '~/libs/typeorm-helper/decorators/custom-repository.decorator';

describe('CustomRepository', () => {
  it('stores the entity target on the decorated class', (): void => {
    class WorkoutEntity {}

    @CustomRepository(WorkoutEntity)
    class WorkoutRepository {}

    class ExtendedWorkoutRepository extends WorkoutRepository {}

    expect(getCustomRepositoryEntity(WorkoutRepository)).toBe(WorkoutEntity);
    expect(getCustomRepositoryEntity(ExtendedWorkoutRepository)).toBe(
      WorkoutEntity
    );
  });

  it('rejects an undecorated class', (): void => {
    class UnregisteredRepository {}

    expect(() => getCustomRepositoryEntity(UnregisteredRepository)).toThrow(
      'Custom repository entity metadata is missing.'
    );
  });
});
