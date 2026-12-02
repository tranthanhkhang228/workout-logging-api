import { DECORATORS } from '@nestjs/swagger/dist/constants';
import { ApiParamGlobal } from '~/libs/swagger-helper/decorators/api-param-global.decorator';

class BaseController {
  inherited(): void {}
}

const getParameters = (target: object, property: string): unknown => {
  const handler = Object.getOwnPropertyDescriptor(target, property)?.value as
    | (() => void)
    | undefined;
  return handler && Reflect.getOwnMetadata(DECORATORS.API_PARAMETERS, handler);
};

describe('ApiParamGlobal', () => {
  const options = { name: 'userId', type: String, description: 'User ID' };

  it.each([undefined, [] as never[]])(
    'adds the path parameter to each own method when the selection is %p',
    (methods): void => {
      @ApiParamGlobal(options, methods)
      class ExampleController extends BaseController {
        list(): void {}

        detail(): void {}

        get value(): string {
          return 'data';
        }
      }

      const expected = [{ ...options, in: 'path', required: true }];
      expect(getParameters(ExampleController.prototype, 'list')).toEqual(
        expected
      );
      expect(getParameters(ExampleController.prototype, 'detail')).toEqual(
        expected
      );
      expect(
        getParameters(BaseController.prototype, 'inherited')
      ).toBeUndefined();
      expect(
        Reflect.getOwnMetadata(DECORATORS.API_PARAMETERS, ExampleController)
      ).toBeUndefined();
      const descriptor = Object.getOwnPropertyDescriptor(
        ExampleController.prototype,
        'value'
      ) as { get: () => string };
      expect(
        Reflect.getOwnMetadata(DECORATORS.API_PARAMETERS, descriptor.get)
      ).toBeUndefined();
    }
  );

  it('adds the parameter only to the selected method', (): void => {
    @ApiParamGlobal<ExampleController>(options, ['detail'])
    class ExampleController {
      list(): void {}

      detail(): void {}
    }

    expect(getParameters(ExampleController.prototype, 'detail')).toEqual([
      { ...options, in: 'path', required: true }
    ]);
    expect(getParameters(ExampleController.prototype, 'list')).toBeUndefined();
  });
});
