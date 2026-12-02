import { parseCsvQueryArray } from '~/core/helpers/csv-query.helper';

describe('parseCsvQueryArray', () => {
  it.each([[undefined], [null], [''], [' , '], [[]], [['', ' , ']]])(
    'omits empty query input %j',
    (input) => {
      expect(parseCsvQueryArray(input)).toBeUndefined();
    }
  );

  it('splits, trims, and drops empty tokens from a comma-separated value', () => {
    expect(parseCsvQueryArray(' bench press, , deadlift,')).toEqual([
      'bench press',
      'deadlift'
    ]);
  });

  it('combines repeated parameters in request order', () => {
    expect(
      parseCsvQueryArray([' bench press, deadlift', 'squat ', 'deadlift'])
    ).toEqual(['bench press', 'deadlift', 'squat', 'deadlift']);
  });

  it('converts non-string primitives into strings', () => {
    expect(parseCsvQueryArray(42)).toEqual(['42']);
    expect(parseCsvQueryArray([true, null, undefined])).toEqual([
      'true',
      'null',
      'undefined'
    ]);
  });

  it('keeps structured values available for downstream validation', () => {
    const object = { name: 'squat' };
    const values = ['squat'];
    const callback = jest.fn();
    const result = parseCsvQueryArray([object, values, callback]);

    expect(result?.[0]).toBe(object);
    expect(result?.[1]).toBe(values);
    expect(result?.[2]).toBe(callback);
  });
});
