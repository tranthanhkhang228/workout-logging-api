import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { configureApp } from '../src/configure-app';
import { HealthController } from '../src/health.controller';

describe('HTTP starter', () => {
  let app: INestApplication;
  let server: Server;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [HealthController],
    }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('returns liveness and Helmet headers', async () => {
    const response = await request(server)
      .get('/health')
      .expect(200, { status: 'ok' });
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).not.toContain(
      'cdn.jsdelivr.net',
    );
  });

  it('publishes the OpenAPI liveness operation', async () => {
    const response = await request(server)
      .get('/docs/openapi.json')
      .expect('Content-Type', /json/)
      .expect(200);
    expect(response.body).toHaveProperty('openapi');
    expect(response.body).toHaveProperty([
      'paths',
      '/health',
      'get',
      'responses',
      '200',
    ]);
  });

  it.each(['/docs', '/DOCS/'])(
    'serves Scalar at %s with a pinned bundle and route-specific policy',
    async (path) => {
      const response = await request(server)
        .get(path)
        .expect('Content-Type', /html/)
        .expect(200);
      expect(response.text).toMatch(/@scalar\/api-reference@\d+\.\d+\.\d+\//);
      expect(response.text).toContain('/docs/openapi.json');
      expect(response.headers['content-security-policy']).toContain(
        'https://cdn.jsdelivr.net',
      );
    },
  );
});
