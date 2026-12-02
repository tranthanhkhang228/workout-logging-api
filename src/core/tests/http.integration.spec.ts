import { MAX_BATCH_SIZE } from '~/workout-entries/constants/workout.constant';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { TYPEORM_MODULE_OPTIONS } from '@nestjs/typeorm/dist/typeorm.constants';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '~/app.module';
import { Bootstrap } from '~/core/bootstraps/bootstrap';
import { SwaggerHelper } from '~/libs/swagger-helper';

describe('HTTP API contracts', () => {
  let app: NestExpressApplication;
  let server: Server;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TYPEORM_MODULE_OPTIONS)
      .useValue({ type: 'postgres' })
      .overrideProvider(getDataSourceToken())
      .useValue({
        isInitialized: false,
        entityMetadatas: [],
        options: { type: 'postgres' },
        getRepository: jest.fn().mockReturnValue({})
      })
      .compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false
    });
    const factory = jest.spyOn(NestFactory, 'create').mockResolvedValue(app);
    try {
      const bootstrap = new Bootstrap();
      await bootstrap.initApp();
      bootstrap.initPipes();
      bootstrap.buildSwagger();
      new SwaggerHelper({
        app,
        appEnv: 'test',
        appPrefix: 'custom',
        title: 'Custom documentation',
        description: '',
        version: '1.0.0',
        disablePrivateDocument: true,
        scalarConfig: { theme: 'purple', layout: 'classic' }
      }).buildDocuments();
      await app.init();
    } finally {
      factory.mockRestore();
    }
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app?.close();
  });

  afterEach(() => jest.restoreAllMocks());

  it('rejects and logs an empty workout batch with its request ID', async () => {
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    const response = await request(server)
      .post(
        '/api/v1/users/01943ea5-07a0-7000-8000-000000000001/workout-entries'
      )
      .set('Timezone', 'UTC')
      .send({ date: '12/02/2026', entries: [] })
      .expect('X-Request-Id', /^[\da-f-]{36}$/i)
      .expect(400, {
        statusCode: 400,
        error: 'Bad Request',
        message: ['entries_must_contain_at_least_1_elements']
      });
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toMatchObject({
      event: 'request_completed',
      requestId: response.get('X-Request-Id'),
      method: 'POST',
      route: '/api/v1/users/:id/workout-entries',
      statusCode: 400
    });
    expect(log.mock.calls[0][0]).toHaveProperty(
      'durationMs',
      expect.any(Number)
    );
  });

  it('returns keys and property paths for multiple nested DTO errors', async () => {
    await request(server)
      .post(
        '/api/v1/users/01943ea5-07a0-7000-8000-000000000001/workout-entries'
      )
      .set('Timezone', 'UTC')
      .send({
        date: '12/02/2026',
        entries: [
          {
            exerciseName: 'Bench Press',
            sets: [
              { reps: 0, weight: -1, unit: 'kg' },
              { reps: 8, weight: -2, unit: 'lb' }
            ]
          }
        ]
      })
      .expect(400, {
        statusCode: 400,
        error: 'Bad Request',
        messages: [
          {
            key: 'reps_must_not_be_less_than_1',
            property: 'entries.0.sets.0.reps'
          },
          {
            key: 'weight_must_not_be_less_than_0',
            property: 'entries.0.sets.0.weight'
          },
          {
            key: 'weight_must_not_be_less_than_0',
            property: 'entries.0.sets.1.weight'
          }
        ]
      });
  });

  it('validates userId with the shared ID decorator on all workout routes', async () => {
    const api = '/api/v1/users/client';
    const entries = api + '/workout-entries';
    const records = api + '/personal-records';
    const error = {
      statusCode: 400,
      error: 'Bad Request',
      message: 'id_param_must_be_uuid'
    };
    await request(server)
      .post(entries)
      .set('Timezone', 'UTC')
      .send({
        date: '12/02/2026',
        entries: [
          {
            exerciseName: 'Bench Press',
            sets: [{ reps: 1, weight: 0, unit: 'kg' }]
          }
        ]
      })
      .expect(400, error);
    await request(server).get(entries).expect(400, error);
    await request(server)
      .get(records)
      .query({ exerciseName: 'Bench Press' })
      .expect(400, error);
  });

  it('rejects malformed and unknown workout query fields', async () => {
    const user = '/api/v1/users/01943ea5-07a0-7000-8000-000000000001';
    await request(server)
      .get(user + '/workout-entries')
      .query({ limit: '1e1' })
      .expect(400);
    await request(server)
      .get(user + '/workout-entries')
      .query({ extra: 'value' })
      .expect(400);
    await request(server)
      .get(user + '/workout-entries')
      .query({ unit: 'kg' })
      .expect(400);
    await request(server)
      .get(user + '/personal-records')
      .query({ exerciseName: 'Bench Press', unit: 'oz' })
      .expect(400);
  });

  it('requires a timezone header for workout logging', async () => {
    await request(server)
      .post(
        '/api/v1/users/01943ea5-07a0-7000-8000-000000000001/workout-entries'
      )
      .send({
        date: '12/02/2026',
        entries: [
          {
            exerciseName: 'Bench Press',
            sets: [{ reps: 1, weight: 10, unit: 'kg' }]
          }
        ]
      })
      .expect(400, {
        statusCode: 400,
        error: 'Bad Request',
        message: 'invalid_timezone_header'
      });
  });

  it('returns liveness and Helmet headers', async () => {
    const response = await request(server)
      .get('/api/v1/health')
      .expect(200, { status: 'ok' });
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toBeUndefined();
  });

  it('passes Scalar options through to the renderer', async () => {
    const response = await request(server).get('/custom/docs').expect(200);

    expect(response.text).toMatch(/"theme":\s*"purple"/);
    expect(response.text).toMatch(/"layout":\s*"classic"/);
    expect(response.text).toContain('/custom/docs/openapi.json');
  });

  it('returns 404 for the old health URL', async () => {
    await request(server).get('/health').expect(404);
  });

  it('publishes the OpenAPI liveness operation', async () => {
    const response = await request(server)
      .get('/api/v1/docs/openapi.json')
      .expect('Content-Type', /json/)
      .expect(200);
    expect(response.body).toHaveProperty('openapi');
    expect(response.body).toHaveProperty([
      'paths',
      '/api/v1/health',
      'get',
      'responses',
      '200'
    ]);
  });

  it('publishes all workout operations and the batch logging payload', async () => {
    const response = await request(server)
      .get('/api/v1/docs/openapi.json')
      .expect(200);
    const entries = '/api/v1/users/{id}/workout-entries';
    const records = '/api/v1/users/{id}/personal-records';
    expect(response.body).toHaveProperty(
      ['paths', entries, 'post', 'parameters'],
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Timezone',
          in: 'header',
          required: true
        })
      ])
    );
    expect(response.body).toHaveProperty(
      [
        'components',
        'schemas',
        'LoggingBatchDto',
        'properties',
        'date',
        'example'
      ],
      '12/02/2026'
    );
    expect(response.body).not.toHaveProperty([
      'components',
      'schemas',
      'LoggingEntryDto',
      'properties',
      'date'
    ]);
    expect(response.body).toHaveProperty(
      ['paths', records, 'get', 'parameters'],
      expect.arrayContaining([
        expect.objectContaining({
          name: 'exerciseName',
          in: 'query',
          required: true
        }),
        expect.objectContaining({
          name: 'compareTo',
          in: 'query',
          required: false
        }),
        expect.objectContaining({
          name: 'unit',
          schema: { type: 'string', default: 'kg', enum: ['kg', 'lb', 'st'] }
        })
      ])
    );
    expect(response.body).toHaveProperty(
      ['paths', entries, 'get', 'parameters'],
      expect.arrayContaining([
        expect.objectContaining({ name: 'id', in: 'path', required: true }),
        expect.objectContaining({
          name: 'limit',
          in: 'query',
          required: false,
          schema: { type: 'integer', default: 10, minimum: 1, maximum: 1000 }
        }),
        expect.objectContaining({
          name: 'after',
          in: 'query',
          required: false,
          schema: { type: 'string', format: 'uuid' }
        }),
        expect.objectContaining({
          name: 'before',
          in: 'query',
          required: false,
          schema: { type: 'string', format: 'uuid' }
        }),
        expect.objectContaining({
          name: 'from',
          in: 'query',
          schema: {
            type: 'integer',
            minimum: 0,
            maximum: 4133980799
          }
        })
      ])
    );
    expect(response.body).toHaveProperty(
      ['paths', entries, 'get', 'parameters'],
      expect.not.arrayContaining([expect.objectContaining({ name: 'unit' })])
    );
    expect(response.body).toHaveProperty(
      [
        'components',
        'schemas',
        'WorkoutHistoryResponse',
        'properties',
        'items'
      ],
      {
        type: 'array',
        items: { $ref: '#/components/schemas/WorkoutEntryResponse' }
      }
    );
    expect(response.body).not.toHaveProperty([
      'components',
      'schemas',
      'WorkoutHistoryResponse',
      'properties',
      'entries'
    ]);
    expect(response.body).toHaveProperty([
      'paths',
      entries,
      'get',
      'responses',
      '200'
    ]);
    expect(response.body).toHaveProperty([
      'paths',
      records,
      'get',
      'responses',
      '200'
    ]);
    expect(response.body).toHaveProperty([
      'paths',
      entries,
      'post',
      'responses',
      '409'
    ]);
    expect(response.body).toHaveProperty(
      [
        'paths',
        entries,
        'post',
        'requestBody',
        'content',
        'application/json',
        'schema'
      ],
      { $ref: '#/components/schemas/LoggingBatchDto' }
    );
    expect(response.body).toHaveProperty(
      ['components', 'schemas', 'LoggingBatchDto', 'properties', 'entries'],
      {
        type: 'array',
        minItems: 1,
        maxItems: MAX_BATCH_SIZE,
        items: { $ref: '#/components/schemas/LoggingEntryDto' }
      }
    );
  });

  it('publishes workout response examples in OpenAPI', async () => {
    const response = await request(server)
      .get('/api/v1/docs/openapi.json')
      .expect(200);
    const schemas = ['components', 'schemas'];
    for (const schema of ['LoggingSetDto', 'WorkoutSetResponse']) {
      expect(response.body).toHaveProperty(
        [...schemas, schema, 'properties', 'unit', 'enum'],
        ['kg', 'lb', 'st']
      );
    }
    expect(response.body).toHaveProperty(
      [
        ...schemas,
        'WorkoutEntryResponse',
        'properties',
        'exerciseName',
        'example'
      ],
      'Bench Press'
    );
    expect(response.body).toHaveProperty(
      [...schemas, 'WorkoutSetResponse', 'properties', 'weightKg', 'example'],
      61.23496995
    );
    expect(response.body).toHaveProperty(
      [
        ...schemas,
        'WorkoutHistoryResponse',
        'properties',
        'nextCursor',
        'example'
      ],
      null
    );
    expect(response.body).toHaveProperty(
      [...schemas, 'PersonalRecordResponse', 'properties', 'reps', 'example'],
      8
    );
    expect(response.body).toHaveProperty(
      [
        ...schemas,
        'RecordPeriodResponse',
        'properties',
        'highestVolumeSet',
        'example',
        'value'
      ],
      489.87976
    );
  });

  it.each(['/api/v1/docs', '/API/V1/DOCS/'])(
    'serves Scalar at %s with a pinned bundle and route-specific policy',
    async (path) => {
      const response = await request(server)
        .get(path)
        .expect('Content-Type', /html/)
        .expect(200);
      expect(response.text).toMatch(/@scalar\/api-reference@\d+\.\d+\.\d+/);
      expect(response.text).toContain('/api/v1/docs/openapi.json');
      expect(response.text).toContain('Scalar.createApiReference');
      const nonce = /nonce="([^"]+)"/.exec(response.text)?.[1];
      expect(nonce).toBeDefined();
      expect(response.headers['content-security-policy']).toContain(
        `'nonce-${nonce}'`
      );
      expect(response.headers['content-security-policy']).not.toContain(
        'https://cdn.jsdelivr.net'
      );
    }
  );
});
