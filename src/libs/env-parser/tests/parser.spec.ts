import { z } from 'zod';
import { parse } from '~/libs/env-parser/parser';

describe('parse', () => {
  const schema = {
    PORT: z.number().int().positive(),
    DATABASE: {
      HOST: z.string().min(1),
      TLS: {
        ENABLED: z.boolean(),
        MODE: z.enum(['require', 'prefer']).default('require')
      }
    }
  };

  it('maps environment prefixes to nested settings and ignores unrelated keys', (): void => {
    expect(
      parse(
        {
          PORT: '3000',
          DATABASE_HOST: 'localhost',
          DATABASE_TLS_ENABLED: 'YeS',
          DATABASE_TLS_ENABLED_EXTRA: 'no',
          OTHER_DATABASE_HOST: 'other'
        },
        schema
      )
    ).toEqual({
      PORT: 3000,
      DATABASE: { HOST: 'localhost', TLS: { ENABLED: true, MODE: 'require' } }
    });
  });

  it('reports validation failures using full environment keys in schema order', (): void => {
    expect(() =>
      parse(
        { PORT: '-1', DATABASE_HOST: '', DATABASE_TLS_ENABLED: 'maybe' },
        schema
      )
    ).toThrow(
      '\nPORT: Number must be greater than 0\nDATABASE_HOST: String must contain at least 1 character(s)\nDATABASE_TLS_ENABLED: Expected boolean, received string'
    );
  });
});
