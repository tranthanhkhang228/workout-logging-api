import { assertNever } from '~/libs/env-parser/type';

describe('assertNever', () => {
  it('throws with the unexpected runtime value', (): void => {
    expect(() => assertNever('unknown' as never)).toThrow(
      'Unexpected value: unknown'
    );
  });
});
