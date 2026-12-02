import { ConsoleLogger, Logger } from '@nestjs/common';
import express from 'express';
import request from 'supertest';
import { requestLoggingMiddleware } from './request-logging.middleware';

describe('requestLoggingMiddleware', () => {
  const app = express();
  app.use(requestLoggingMiddleware);
  app.get('/users/:id', (_request, response) => {
    response.sendStatus(200);
  });

  beforeEach(() => {
    Logger.overrideLogger(new ConsoleLogger({ json: true }));
  });
  afterEach(() => {
    jest.restoreAllMocks();
    Logger.overrideLogger(new ConsoleLogger());
  });

  it('writes one JSON event per response with a generated ID and a route template', async () => {
    const output = jest.spyOn(process.stdout, 'write').mockReturnValue(true);
    const response = await request(app)
      .get('/users/private-client?key=private-value')
      .set('X-Request-Id', 'caller-provided-id')
      .expect('X-Request-Id', /^[\da-f-]{36}$/i)
      .expect(200);

    expect(output).toHaveBeenCalledTimes(1);
    const line = String(output.mock.calls[0][0]);
    const record: unknown = JSON.parse(line);
    expect(record).toMatchObject({
      level: 'log',
      context: 'HttpRequest',
      message: {
        event: 'request_completed',
        requestId: response.get('X-Request-Id'),
        method: 'GET',
        route: '/users/:id',
        statusCode: 200
      }
    });
    expect(record).toHaveProperty(
      ['message', 'durationMs'],
      expect.any(Number)
    );
    expect(line).not.toMatch(/private-client|private-value|caller-provided-id/);
  });

  it('logs an unmatched response without the raw path', async () => {
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    const response = await request(app).get('/private-path').expect(404);
    expect(log).toHaveBeenCalledTimes(1);
    const event: unknown = log.mock.calls[0][0];
    expect(event).toMatchObject({
      requestId: response.get('X-Request-Id'),
      route: null,
      statusCode: 404
    });
    expect(event).toHaveProperty('durationMs', expect.any(Number));
  });
});
