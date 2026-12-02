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

describe('HTTP starter', () => {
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
    app = module.createNestApplication<NestExpressApplication>();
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

  it('rejects an empty workout batch', async () => {
    await request(server)
      .post('/api/v1/users/client/workout-entries')
      .send({ entries: [] })
      .expect(400);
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

  it('publishes all workout operations and both logging payload shapes', async () => {
    const response = await request(server)
      .get('/api/v1/docs/openapi.json')
      .expect(200);
    const entries = '/api/v1/users/{userId}/workout-entries';
    const records = '/api/v1/users/{userId}/personal-records';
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
        'schema',
        'oneOf'
      ],
      [
        { $ref: '#/components/schemas/LoggingEntryDto' },
        { $ref: '#/components/schemas/LoggingBatchDto' }
      ]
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
