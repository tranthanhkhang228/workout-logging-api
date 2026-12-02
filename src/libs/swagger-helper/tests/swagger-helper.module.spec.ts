import { GLOBAL_MODULE_METADATA } from '@nestjs/common/constants';
import { SwaggerHelperModule } from '~/libs/swagger-helper';

describe('SwaggerHelperModule', () => {
  it('registers the global module without feature dependencies', (): void => {
    const registration = SwaggerHelperModule.forRoot();

    expect(registration).toEqual({
      module: SwaggerHelperModule,
      imports: [],
      providers: [],
      exports: []
    });
    expect(
      Reflect.getOwnMetadata(GLOBAL_MODULE_METADATA, registration.module)
    ).toBe(true);
  });
});
