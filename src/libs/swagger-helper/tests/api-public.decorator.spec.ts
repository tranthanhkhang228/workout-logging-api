import 'reflect-metadata';
import { SWAGGER_CONSTANTS } from '~/libs/swagger-helper/constants/swagger-constants';
import { ApiPublic } from '~/libs/swagger-helper/decorators/api-public.decorator';

describe('ApiPublic', () => {
  it('marks the handler as public and preserves its descriptor', (): void => {
    const handler = (): string => 'data';
    const descriptor = { value: handler };

    expect(ApiPublic()({}, 'detail', descriptor)).toBe(descriptor);
    expect(Reflect.getOwnMetadata(SWAGGER_CONSTANTS.PUBLIC_API, handler)).toBe(
      true
    );
  });

  it('leaves accessor descriptors unchanged', (): void => {
    const getter = (): string => 'data';
    const descriptor = { get: getter };

    expect(ApiPublic()({}, 'value', descriptor)).toBe(descriptor);
    expect(Reflect.hasOwnMetadata(SWAGGER_CONSTANTS.PUBLIC_API, getter)).toBe(
      false
    );
  });
});
