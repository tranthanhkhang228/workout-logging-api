import { Logger } from '@nestjs/common';
import { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { REQUEST_ID_HEADER } from '~/core/constants/app.constant';

const logger = new Logger('HttpRequest');

export const requestLoggingMiddleware: RequestHandler = (
  request,
  response,
  next
): void => {
  const start = performance.now();
  const requestId = randomUUID();
  response.setHeader(REQUEST_ID_HEADER, requestId);

  response.once('finish', () => {
    const matchedRoute = request.route as { path?: unknown } | undefined;
    const path = matchedRoute?.path;

    logger.log({
      event: 'request_completed',
      requestId,
      method: request.method,
      route: typeof path === 'string' ? path : null,
      statusCode: response.statusCode,
      durationMs: Number((performance.now() - start).toFixed(3))
    });
  });

  next();
};
