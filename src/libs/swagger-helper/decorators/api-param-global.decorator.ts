import { ApiParam, ApiParamOptions } from '@nestjs/swagger';

type ClassPrototype = {
  constructor: new (...args: never[]) => unknown;
  [key: string]: unknown;
};

const getPrototype = (target: unknown): ClassPrototype =>
  (target as { prototype: ClassPrototype }).prototype;

export const ApiParamGlobal = <T>(
  options: ApiParamOptions,
  appliedMethods?: (keyof T)[]
): ClassDecorator => {
  return (target) => {
    const prototype = getPrototype(target);
    const descriptors = Object.getOwnPropertyDescriptors(prototype);

    for (const [propName, descriptor] of Object.entries(descriptors)) {
      const isMethod =
        typeof descriptor.value === 'function' && propName !== 'constructor';

      if (!isMethod) {
        continue;
      }

      if (
        appliedMethods?.length &&
        !appliedMethods.includes(propName as keyof T)
      ) {
        continue;
      }

      ApiParam(options)(prototype, propName, descriptor);
    }
  };
};
