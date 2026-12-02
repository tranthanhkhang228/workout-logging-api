import { SWAGGER_CONSTANTS } from '../constants/swagger-constants';

export const ApiPermissions =
  (permissions: string[]): MethodDecorator =>
  (_target, _propertyKey, descriptor) => {
    if (descriptor?.value) {
      Reflect.defineMetadata(
        SWAGGER_CONSTANTS.PERMISSIONS,
        permissions,
        descriptor.value
      );
    }
    return descriptor;
  };
