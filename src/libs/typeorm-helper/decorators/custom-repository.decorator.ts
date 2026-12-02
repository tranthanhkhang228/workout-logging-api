import 'reflect-metadata';
import { EntityTarget } from 'typeorm';
import { CUSTOM_REPOSITORY_ENTITY } from '~/libs/typeorm-helper/constants/typeorm-helper.constant';

export const CustomRepository = (
  entity: EntityTarget<object>
): ClassDecorator => {
  return (target) => {
    Reflect.defineMetadata(CUSTOM_REPOSITORY_ENTITY, entity, target);
  };
};

export const getCustomRepositoryEntity = (
  target: object
): EntityTarget<object> => {
  const entity = Reflect.getMetadata(CUSTOM_REPOSITORY_ENTITY, target) as
    | EntityTarget<object>
    | undefined;

  if (!entity) {
    throw new Error('Custom repository entity metadata is missing.');
  }

  return entity;
};
