import { SWAGGER_CONSTANTS } from '~/libs/swagger-helper/constants/swagger-constants';

export const ApiPublic = (): MethodDecorator => {
  return (_target, _key, descriptor) => {
    if (descriptor?.value) {
      Reflect.defineMetadata(
        SWAGGER_CONSTANTS.PUBLIC_API,
        true,
        descriptor.value
      );
    }
    return descriptor;
  };
};
