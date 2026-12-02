import { Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import {
  OpenAPIObject,
  SecurityRequirementObject
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { ApiPermissions } from '~/libs/swagger-helper/decorators/api-permissions.decorator';
import { ApiPublic } from '~/libs/swagger-helper/decorators/api-public.decorator';
import { SwaggerHelper } from '~/libs/swagger-helper/services/swagger-helper.service';
import { OperationWithPermissions } from '~/libs/swagger-helper/services/swagger-helper.utils';
import { SwaggerInitialization } from '~/libs/swagger-helper/types/swagger-initialization.type';

class ExampleController {
  @ApiPublic()
  secondPublic(): string {
    return 'second';
  }

  @ApiPublic()
  @ApiPermissions(['workout:read'])
  firstPublic(): string {
    return 'first';
  }

  @ApiPermissions(['workout:write'])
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
  options: Partial<SwaggerInitialization> = {},
  registerRoute = jest.fn()
): SwaggerHelper => {
  jest.spyOn(SwaggerModule, 'createDocument').mockReturnValue(document);
  const app = {
    getHttpAdapter: (): unknown => ({
      getInstance: (): unknown => ({ get: registerRoute })
    }),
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

  it('passes custom schemes and requirements to the OpenAPI builder without adding bearer auth', (): void => {
    const createOpenApiDocument = jest.spyOn(SwaggerModule, 'createDocument');
    createHelper(createDocument(), {
      addBearerAuth: false,
      securities: [
        {
          name: 'tenant',
          options: { type: 'apiKey', in: 'header', name: 'X-Tenant' }
        }
      ],
      securityRequirements: [{ name: 'tenant' }]
    }).getPublicDocument();

    expect(createOpenApiDocument).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        info: {
          title: 'Test',
          description: 'Test documentation',
          version: '1.0',
          contact: {}
        },
        components: {
          securitySchemes: {
            tenant: { type: 'apiKey', in: 'header', name: 'X-Tenant' }
          }
        },
        security: [{ tenant: [] }]
      })
    );
  });

  it('retains request and response schemas along with recursively referenced dependencies', (): void => {
    const document = createDocument();
    const schemaRef = (name: string): { $ref: string } => ({
      $ref: `#/components/schemas/${name}`
    });
    const schemas = {
      WorkoutInput: { properties: { set: schemaRef('WorkoutSet') } },
      WorkoutOutput: { properties: { set: schemaRef('WorkoutSet') } },
      WorkoutSet: {
        allOf: [
          schemaRef('WorkoutInput'),
          schemaRef('Measurement'),
          schemaRef('Absent')
        ]
      },
      Measurement: { type: 'number' },
      PrivateOutput: { type: 'string' }
    };
    document.components = { schemas };
    document.paths['/public'] = {
      post: {
        operationId: 'ExampleController_firstPublic',
        requestBody: {
          content: {
            'application/json': { schema: schemaRef('WorkoutInput') }
          }
        },
        responses: { '201': { description: 'Created' } }
      }
    };
    document.paths['/public-response'] = {
      get: {
        operationId: 'ExampleController_secondPublic',
        responses: {
          '200': {
            description: 'OK',
            content: {
              'application/json': { schema: schemaRef('WorkoutOutput') }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' }
        }
      }
    };
    document.paths['/private'] = {
      get: {
        operationId: 'ExampleController_privateOperation',
        responses: {
          '200': {
            description: 'OK',
            content: {
              'application/json': { schema: schemaRef('PrivateOutput') }
            }
          }
        }
      }
    };

    expect(
      createHelper(document).getPublicDocument().components?.schemas
    ).toEqual({
      WorkoutInput: schemas.WorkoutInput,
      WorkoutOutput: schemas.WorkoutOutput,
      WorkoutSet: schemas.WorkoutSet,
      Measurement: schemas.Measurement
    });
  });

  it('appends permissions to matching private operations and preserves other operations', (): void => {
    const document = createDocument();
    const annotated: OperationWithPermissions = {
      operationId: 'ExampleController_firstPublic',
      responses: {},
      'x-permissions': ['tenant:read']
    };
    const privateOperation: OperationWithPermissions = {
      operationId: 'ExampleController_privateOperation',
      responses: {}
    };
    const unannotated: OperationWithPermissions = {
      operationId: 'ExampleController_secondPublic',
      responses: {}
    };
    document.paths['/public'] = { get: annotated, post: unannotated };
    document.paths['/private'] = { post: privateOperation };

    createHelper(document).buildPrivateDocuments();

    expect(annotated['x-permissions']).toEqual(['tenant:read', 'workout:read']);
    expect(privateOperation['x-permissions']).toEqual(['workout:write']);
    expect(unannotated).not.toHaveProperty('x-permissions');
  });

  it.each([
    {
      options: {},
      paths: [
        '/docs/openapi.json',
        '/docs-json',
        '/docs',
        '/documents/openapi.json',
        '/documents-json',
        '/documents'
      ]
    },
    {
      options: { appPrefix: 'api/v1', disablePrivateDocument: true },
      paths: ['/api/v1/docs/openapi.json', '/api/v1/docs-json', '/api/v1/docs']
    },
    {
      options: { appPrefix: 'api/v1' },
      paths: [
        '/api/v1/docs/openapi.json',
        '/api/v1/docs-json',
        '/api/v1/docs',
        '/api/v1/documents/openapi.json',
        '/api/v1/documents-json',
        '/api/v1/documents'
      ]
    }
  ])(
    'registers the enabled document routes for $options',
    ({ options, paths }): void => {
      jest.spyOn(Logger.prototype, 'log').mockImplementation((): void => {});
      const registerRoute = jest.fn();
      createHelper(createDocument(), options, registerRoute).buildDocuments();

      expect(registerRoute.mock.calls.map(([path]: [string]) => path)).toEqual(
        paths
      );
    }
  );
});
