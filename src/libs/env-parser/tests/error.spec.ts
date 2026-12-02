import { parseError, throwErrors } from '~/libs/env-parser/error';

describe('environment parser errors', () => {
  it('flattens failed leaves and leaves successful results out of the report', (): void => {
    expect(
      parseError({
        PORT: { success: false, message: 'Expected number' },
        DATABASE: {
          HOST: { success: true, message: '', value: 'localhost' },
          TLS: { MODE: { success: false, message: 'Expected TLS mode' } }
        }
      })
    ).toEqual([
      { key: 'PORT', message: 'Expected number' },
      { key: 'DATABASE_TLS_MODE', message: 'Expected TLS mode' }
    ]);
  });

  it('formats every failure on its own line', (): void => {
    expect(() =>
      throwErrors([
        { key: 'PORT', message: 'Expected number' },
        { key: 'HOST', message: 'Required' }
      ])
    ).toThrow('\nPORT: Expected number\nHOST: Required');
  });
});
