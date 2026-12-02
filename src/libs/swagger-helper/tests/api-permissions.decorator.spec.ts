import 'reflect-metadata';
import { SWAGGER_CONSTANTS } from '~/libs/swagger-helper/constants/swagger-constants';
import { ApiPermissions } from '~/libs/swagger-helper/decorators/api-permissions.decorator';

describe('ApiPermissions', () => {
  it('associates the declared permission list with the decorated handler', (): void => {
    class ExampleController {
      @ApiPermissions(['workout:read', 'workout:write'])
      detail(): void {}

      list(): void {}
    }

    const detail = Object.getOwnPropertyDescriptor(
      ExampleController.prototype,
      'detail'
    )?.value as () => void;
    const list = Object.getOwnPropertyDescriptor(
      ExampleController.prototype,
      'list'
    )?.value as () => void;

    expect(
      Reflect.getOwnMetadata(SWAGGER_CONSTANTS.PERMISSIONS, detail)
    ).toEqual(['workout:read', 'workout:write']);
    expect(Reflect.hasOwnMetadata(SWAGGER_CONSTANTS.PERMISSIONS, list)).toBe(
      false
    );
  });

  it('leaves accessor descriptors unchanged', (): void => {
    const getter = (): string => 'data';
    const descriptor = { get: getter };

    expect(ApiPermissions(['workout:read'])({}, 'value', descriptor)).toBe(
      descriptor
    );
    expect(Reflect.hasOwnMetadata(SWAGGER_CONSTANTS.PERMISSIONS, getter)).toBe(
      false
    );
  });
});
