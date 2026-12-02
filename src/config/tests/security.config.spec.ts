import type { CustomOrigin } from '@nestjs/common/interfaces/external/cors-options.interface';

describe('security.config', () => {
  const loadSecurityConfig = (corsOrigins: string) => {
    jest.resetModules();
    jest.replaceProperty(process, 'env', {
      ...process.env,
      APP_CORS_ORIGINS: corsOrigins
    });

    return jest.requireActual<typeof import('~/config/security.config')>(
      '~/config/security.config'
    );
  };

  const resolveOrigin = async (
    corsOrigins: string,
    requestOrigin?: string
  ): Promise<{ err: Error | null; allowed: boolean }> => {
    const { getCorsConfig } = loadSecurityConfig(corsOrigins);
    const originHandler = getCorsConfig().origin;

    return new Promise((resolve) => {
      if (typeof originHandler !== 'function') {
        throw new Error('Expected a function-based CORS origin handler');
      }

      // Express passes undefined when there is no Origin header.
      const handleOrigin = originHandler as (
        origin: string | undefined,
        callback: Parameters<CustomOrigin>[1]
      ) => void;
      handleOrigin(requestOrigin, (err, allowed) => {
        resolve({ err, allowed: allowed === true });
      });
    });
  };

  afterEach(() => {
    jest.restoreAllMocks();
    jest.resetModules();
  });

  it('allows browsers to send the workout timezone header', () => {
    const { getCorsConfig } = loadSecurityConfig('http://localhost:3000');
    expect(getCorsConfig().allowedHeaders).toContain('Timezone');
  });

  it('exposes the request ID header to permitted browser origins', () => {
    const { getCorsConfig } = loadSecurityConfig('http://localhost:3000');
    expect(getCorsConfig().exposedHeaders).toContain('X-Request-Id');
  });

  it('allows an exact origin match', async () => {
    await expect(
      resolveOrigin('http://localhost:3000', 'http://localhost:3000')
    ).resolves.toEqual({
      err: null,
      allowed: true
    });
  });

  it('rejects an exact origin mismatch', async () => {
    const result = await resolveOrigin(
      'http://localhost:3000',
      'http://localhost:4000'
    );

    expect(result.allowed).toBe(false);
    expect(result.err).toBeInstanceOf(Error);
    expect(result.err?.message).toBe('Origin not allowed by CORS');
  });

  it('allows wildcard subdomain matches', async () => {
    await expect(
      resolveOrigin('https://*.example.com', 'https://app.example.com')
    ).resolves.toEqual({
      err: null,
      allowed: true
    });
  });

  it('allows nested wildcard subdomain matches', async () => {
    await expect(
      resolveOrigin('https://*.example.com', 'https://preview.api.example.com')
    ).resolves.toEqual({
      err: null,
      allowed: true
    });
  });

  it('rejects wildcard matches when the scheme differs', async () => {
    const result = await resolveOrigin(
      'https://*.example.com',
      'http://app.example.com'
    );

    expect(result.allowed).toBe(false);
    expect(result.err?.message).toBe('Origin not allowed by CORS');
  });

  it('normalizes trailing slashes before matching', async () => {
    await expect(
      resolveOrigin('http://localhost:3000/', 'http://localhost:3000')
    ).resolves.toEqual({
      err: null,
      allowed: true
    });
  });

  it('normalizes whitespace and repeated trailing slashes on both origins', async () => {
    await expect(
      resolveOrigin('  https://example.com////  ', '  https://example.com//  ')
    ).resolves.toEqual({ err: null, allowed: true });
  });

  it('ignores origins made entirely of slashes or whitespace', () => {
    const { getAllowedCorsOrigins } = loadSecurityConfig(
      '////,   ,https://example.com/'
    );

    expect(getAllowedCorsOrigins()).toEqual(['https://example.com']);
  });

  it('preserves Unicode characters before a trailing slash', () => {
    const { getAllowedCorsOrigins } = loadSecurityConfig(
      'https://example.com/a\u200d/'
    );

    expect(getAllowedCorsOrigins()).toEqual(['https://example.com/a\u200d']);
  });

  it('preserves long slash runs that are not at the end', () => {
    const origin = `https://example.com/${'/'.repeat(10_000)}blocked`;
    const { getAllowedCorsOrigins } = loadSecurityConfig(origin);

    expect(getAllowedCorsOrigins()).toEqual([origin]);
  });

  it('rejects an origin with extra content after its trailing slashes', async () => {
    const result = await resolveOrigin(
      'https://example.com',
      'https://example.com////blocked'
    );

    expect(result.allowed).toBe(false);
    expect(result.err?.message).toBe('Origin not allowed by CORS');
  });

  it('allows requests without an origin header', async () => {
    await expect(resolveOrigin('http://localhost:3000')).resolves.toEqual({
      err: null,
      allowed: true
    });
  });

  it('supports mixed exact and wildcard origin entries', async () => {
    await expect(
      resolveOrigin(
        'http://localhost:3000, https://*.example.com',
        'https://admin.example.com'
      )
    ).resolves.toEqual({
      err: null,
      allowed: true
    });
  });
});
