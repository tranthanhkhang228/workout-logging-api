import {
  OpenAPIObject,
  OperationObject
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import {
  ensureComponents,
  getDocumentRouters,
  getOperationMethods,
  getRequestBody,
  getSchemaReferences,
  getSchemas
} from '~/libs/swagger-helper/services/swagger-helper.utils';

const createDocument = (paths: OpenAPIObject['paths'] = {}): OpenAPIObject => ({
  openapi: '3.0.0',
  info: { title: 'Test', version: '1.0' },
  paths
});

describe('Swagger helper utilities', () => {
  it('initializes components and preserves a registered schema map', (): void => {
    const document = createDocument();

    expect(getSchemas(document)).toEqual({});
    expect(document.components).toEqual({});
    const components = ensureComponents(document);
    const schemas = { User: { type: 'object' } };
    components.schemas = schemas;

    expect(ensureComponents(document)).toBe(components);
    expect(getSchemas(document)).toBe(schemas);
  });

  it('collects operations in HTTP method order and skips path metadata', (): void => {
    const list = { responses: {} };
    const create = { responses: {} };
    const remove = { responses: {} };
    const document = createDocument({
      '/workouts': {
        post: create,
        summary: 'Workout collection',
        get: list,
        parameters: [{ $ref: '#/components/parameters/tenant' }]
      },
      '/workouts/{id}': { delete: remove },
      '/external': { $ref: '#/components/pathItems/external' }
    });

    expect(getOperationMethods(document.paths['/workouts'])).toEqual([
      'get',
      'post'
    ]);
    expect(getDocumentRouters(document)).toEqual([
      { path: '/workouts', method: 'get', action: list },
      { path: '/workouts', method: 'post', action: create },
      { path: '/workouts/{id}', method: 'delete', action: remove }
    ]);
  });

  it('returns inline request bodies and leaves absent or referenced bodies unresolved', (): void => {
    const body = {
      content: { 'application/json': { schema: { type: 'object' } } }
    };
    const operation: OperationObject = { responses: {}, requestBody: body };
    const referencedOperation: OperationObject = {
      responses: {},
      requestBody: { $ref: '#/components/requestBodies/Workout' }
    };

    expect(getRequestBody(operation)).toBe(body);
    expect(getRequestBody(referencedOperation)).toBeUndefined();
    expect(getRequestBody({ responses: {} })).toBeUndefined();
  });

  it('finds references in array items, compositions, and nested properties', (): void => {
    const set = { $ref: '#/components/schemas/Set' };
    const workout = { $ref: '#/components/schemas/Workout' };
    const exercise = { $ref: '#/components/schemas/Exercise' };
    const weight = { $ref: '#/components/schemas/Weight' };
    const schema = {
      items: set,
      allOf: [workout],
      anyOf: [{ type: 'null' }, exercise],
      oneOf: [{ properties: { weight } }],
      properties: { otherSet: set, plain: { type: 'string' } }
    };

    expect(getSchemaReferences(schema)).toEqual([
      set.$ref,
      workout.$ref,
      exercise.$ref,
      weight.$ref,
      set.$ref
    ]);
    expect(getSchemaReferences()).toEqual([]);
  });
});
