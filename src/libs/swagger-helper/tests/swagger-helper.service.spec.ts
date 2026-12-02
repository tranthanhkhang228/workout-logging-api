import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import {
  OpenAPIObject,
  SecurityRequirementObject
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { ApiPublic } from '~/libs/swagger-helper/decorators/api-public.decorator';
import { SwaggerHelper } from '~/libs/swagger-helper/services/swagger-helper.service';
import { SwaggerInitialization } from '~/libs/swagger-helper/types/swagger-initialization.type';

class ExampleController {
  @ApiPublic()
  secondPublic(): string {
    return 'second';
  }

  @ApiPublic()
  firstPublic(): string {
    return 'first';
  }

  privateOperation(): string {
    return 'private';
  }
}

Object.defineProperty(ExampleController.prototype, 'nonHandler', {
  value: 'not a function'
});

const createDocument = (
  security?: SecurityRequirementObject[]
): OpenAPIObject => ({
  openapi: '3.0.0',
  info: { title: 'Test', version: '1.0' },
  paths: {
    '/public': {
      get: {
        operationId: 'ExampleController_firstPublic',
        responses: {},
        security
      }
    }
  }
});

const createHelper = (
  document: OpenAPIObject,
  options: Partial<SwaggerInitialization> = {}
): SwaggerHelper => {
  jest.spyOn(SwaggerModule, 'createDocument').mockReturnValue(document);
  const app = {
    container: {
      getModules: () =>
        new Map([
          [
            'module',
            {
              controllers: new Map([
                ['controller', { metatype: ExampleController }]
              ])
            }
          ]
        ])
    }
  } as unknown as NestExpressApplication;

  return new SwaggerHelper({
    app,
    appEnv: 'test',
    title: 'Test',
    description: 'Test documentation',
    version: '1.0',
    ...options
  });
};

describe('SwaggerHelper document transformations', () => {
  afterEach((): void => {
    jest.restoreAllMocks();
  });

  it('merges singleton group requirements and preserves unrelated alternatives', (): void => {
    const combined = { bearer: ['combined'], tenant: ['combined'] };
    const document = createDocument([
      { bearer: ['first'] },
      { oauth: ['write'] },
      { tenant: [] },
      {},
      combined,
      { bearer: ['last'] }
    ]);
    document.security = [{ tenant: ['global'] }];
    const result = createHelper(document, {
      mergeSecurityGroups: [['bearer', 'tenant']]
    }).getPublicDocument();

    expect(result.paths['/public'].get?.security).toEqual([
      { bearer: ['last'], tenant: [] },
      { oauth: ['write'] },
      {},
      combined
    ]);
    expect(result.paths['/public'].get?.security?.[3]).toBe(combined);
  });

  it('fills missing group members from the last global requirement or empty scopes', (): void => {
    const document = createDocument([{ bearer: ['operation'] }]);
    document.security = [{ tenant: ['old'] }, { tenant: ['new'] }];
    const result = createHelper(document, {
      mergeSecurityGroups: [['bearer', 'tenant', 'workspace']]
    }).getPublicDocument();

    expect(result.paths['/public'].get?.security).toEqual([
      { bearer: ['operation'], tenant: ['new'], workspace: [] }
    ]);
    expect(document.security).toEqual([
      { tenant: ['old'] },
      { tenant: ['new'] }
    ]);
  });

  it('uses empty scopes when global security is absent', (): void => {
    const document = createDocument([{ bearer: [] }]);
    const result = createHelper(document, {
      mergeSecurityGroups: [['bearer', 'tenant']]
    }).getPublicDocument();

    expect(result.paths['/public'].get?.security).toEqual([
      { bearer: [], tenant: [] }
    ]);
  });

  it('processes overlapping groups in their configured order', (): void => {
    const document = createDocument([
      { bearer: ['operation-bearer'] },
      { tenant: ['operation-tenant'] },
      { oauth: ['operation-oauth'] }
    ]);
    document.security = [{ tenant: ['global-tenant'] }];
    const result = createHelper(document, {
      mergeSecurityGroups: [
        ['bearer', 'tenant'],
        ['tenant', 'oauth']
      ]
    }).getPublicDocument();

    expect(result.paths['/public'].get?.security).toEqual([
      { oauth: ['operation-oauth'], tenant: ['global-tenant'] },
      { bearer: ['operation-bearer'], tenant: ['operation-tenant'] }
    ]);
  });

  it.each([undefined, []])(
    'preserves security when merge groups are %p',
    (groups): void => {
      const security: SecurityRequirementObject[] = [
        { bearer: [] },
        { tenant: [] }
      ];
      const result = createHelper(createDocument(security), {
        mergeSecurityGroups: groups
      }).getPublicDocument();

      expect(result.paths['/public'].get?.security).toBe(security);
    }
  );

  it.each([undefined, []])(
    'preserves missing or empty operation security: %p',
    (security): void => {
      const result = createHelper(createDocument(security), {
        mergeSecurityGroups: [['bearer', 'tenant']]
      }).getPublicDocument();

      expect(result.paths['/public'].get?.security).toBe(security);
    }
  );

  it('preserves the original array when no singleton requirement belongs to a group', (): void => {
    const security: SecurityRequirementObject[] = [
      { bearer: [], tenant: [] },
      { oauth: ['read'] }
    ];
    const result = createHelper(createDocument(security), {
      mergeSecurityGroups: [[], ['bearer', 'tenant']]
    }).getPublicDocument();

    expect(result.paths['/public'].get?.security).toBe(security);
  });

  it('includes only public handlers and preserves method order and operation references', (): void => {
    const document = createDocument();
    document.paths = {
      '/private': {
        get: {
          operationId: 'ExampleController_privateOperation',
          responses: {}
        }
      },
      '/shared': {
        get: { operationId: 'ExampleController_firstPublic', responses: {} },
        post: { operationId: 'ExampleController_secondPublic', responses: {} },
        delete: {
          operationId: 'ExampleController_privateOperation',
          responses: {}
        },
        summary: 'Original metadata'
      },
      '/non-handler': {
        get: { operationId: 'ExampleController_nonHandler', responses: {} }
      },
      '/unknown': {
        get: { operationId: 'UnknownController_public', responses: {} }
      }
    };
    const originalGet = document.paths['/shared'].get;
    const originalPost = document.paths['/shared'].post;
    const result = createHelper(document).getPublicDocument();

    expect(Object.keys(result.paths)).toEqual(['/shared']);
    expect(Object.keys(result.paths['/shared'])).toEqual(['post', 'get']);
    expect(result.paths['/shared'].get).toBe(originalGet);
    expect(result.paths['/shared'].post).toBe(originalPost);
  });

  it('preserves controller handler order when collecting separate public paths', (): void => {
    const document = createDocument();
    document.paths['/second'] = {
      get: { operationId: 'ExampleController_secondPublic', responses: {} }
    };

    expect(
      Object.keys(createHelper(document).getPublicDocument().paths)
    ).toEqual(['/second', '/public']);
  });

  it('produces no public paths when the application has no controller container', (): void => {
    const result = createHelper(createDocument(), {
      app: {} as NestExpressApplication
    }).getPublicDocument();

    expect(result.paths).toEqual({});
  });
});
