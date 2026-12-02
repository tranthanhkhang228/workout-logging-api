import 'reflect-metadata';
import { SWAGGER_CONSTANTS } from '~/libs/swagger-helper/constants/swagger-constants';
import { ApiPublicController } from '~/libs/swagger-helper/decorators/api-public-controller.decorator';

class BaseController {
  inherited(): void {}
}

const isPublic = (target: object, property: string): boolean => {
  const handler = Object.getOwnPropertyDescriptor(target, property)?.value as
    | (() => void)
    | undefined;
  return Boolean(
    handler && Reflect.getOwnMetadata(SWAGGER_CONSTANTS.PUBLIC_API, handler)
  );
};

describe('ApiPublicController', () => {
  it.each([undefined, [] as never[]])(
    'marks all own methods as public when the selection is %p',
    (methods): void => {
      @ApiPublicController(methods)
      class ExampleController extends BaseController {
        list(): void {}

        detail(): void {}

        get value(): string {
          return 'data';
        }
      }

      expect(isPublic(ExampleController.prototype, 'list')).toBe(true);
      expect(isPublic(ExampleController.prototype, 'detail')).toBe(true);
      expect(isPublic(BaseController.prototype, 'inherited')).toBe(false);
      expect(
        Reflect.hasOwnMetadata(SWAGGER_CONSTANTS.PUBLIC_API, ExampleController)
      ).toBe(false);
      const descriptor = Object.getOwnPropertyDescriptor(
        ExampleController.prototype,
        'value'
      ) as { get: () => string };
      expect(
        Reflect.hasOwnMetadata(SWAGGER_CONSTANTS.PUBLIC_API, descriptor.get)
      ).toBe(false);
    }
  );

  it('marks only the selected method as public', (): void => {
    @ApiPublicController<ExampleController>(['detail'])
    class ExampleController {
      list(): void {}

      detail(): void {}
    }

    expect(isPublic(ExampleController.prototype, 'detail')).toBe(true);
    expect(isPublic(ExampleController.prototype, 'list')).toBe(false);
  });
});
