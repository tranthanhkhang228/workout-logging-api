import { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { REQUEST_ID_HEADER } from '~/core/constants/app.constant';
import { env } from './env.config';

const normalizeOrigin = (origin: string): string => {
  const normalizedOrigin = origin.trim();
  let end = normalizedOrigin.length;

  while (end > 0 && normalizedOrigin[end - 1] === '/') {
    end--;
  }

  return normalizedOrigin.slice(0, end);
};

const escapeRegex = (value: string): string => {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
};

type CorsOriginRule = {
  pattern: RegExp;
  value: string;
};

export const getAllowedCorsOrigins = (): string[] => {
  return env.APP.CORS_ORIGINS.split(',')
    .map(normalizeOrigin)
    .filter((origin) => origin.length > 0);
};

export const getAllowedCorsOriginRules = (): CorsOriginRule[] => {
  return getAllowedCorsOrigins().map((origin) => {
    const originPattern = escapeRegex(origin).replaceAll(String.raw`\*`, '.*');

    return {
      value: origin,
      pattern: new RegExp(`^${originPattern}$`)
    };
  });
};

export const getCorsConfig = (): CorsOptions => {
  const allowedOriginRules = getAllowedCorsOriginRules();

  return {
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }

      const normalizedOrigin = normalizeOrigin(origin);
      const isAllowedOrigin = allowedOriginRules.some((rule) =>
        rule.pattern.test(normalizedOrigin)
      );

      callback(
        isAllowedOrigin ? null : new Error('Origin not allowed by CORS'),
        isAllowedOrigin
      );
    },
    credentials: false,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: [
      'Authorization',
      'Content-Type',
      'Accept',
      'Origin',
      'Timezone'
    ],
    exposedHeaders: [REQUEST_ID_HEADER],
    optionsSuccessStatus: 204
  };
};
