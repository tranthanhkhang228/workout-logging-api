import { z } from 'zod';
import { getSchemaWithPreprocessor } from '~/libs/env-parser/prepare';

describe('getSchemaWithPreprocessor', () => {
  it.each(['true', 'YES', '1'])('converts %s to true', (input): void => {
    expect(getSchemaWithPreprocessor(z.boolean()).parse(input)).toBe(true);
  });

  it.each(['false', 'NO', '0'])('converts %s to false', (input): void => {
    expect(getSchemaWithPreprocessor(z.boolean()).parse(input)).toBe(false);
  });

  it('preserves native booleans and rejects unrecognized words', (): void => {
    const schema = getSchemaWithPreprocessor(z.boolean());

    expect(schema.parse(false)).toBe(false);
    expect(schema.safeParse('enabled').success).toBe(false);
  });

  it('parses decimal numbers while rejecting scientific notation', (): void => {
    const schema = getSchemaWithPreprocessor(z.number());

    expect(schema.parse('-3.25')).toBe(-3.25);
    expect(schema.parse(0)).toBe(0);
    expect(schema.safeParse('1e3').success).toBe(false);
  });

  it('parses signed integers without losing bigint precision', (): void => {
    const schema = getSchemaWithPreprocessor(z.bigint());

    expect(schema.parse('-9007199254740993')).toBe(-9007199254740993n);
    expect(schema.parse(1n)).toBe(1n);
    expect(schema.safeParse('2.5').success).toBe(false);
  });

  it('validates decoded arrays and objects', (): void => {
    const array = getSchemaWithPreprocessor(z.array(z.number()));
    const object = getSchemaWithPreprocessor(z.object({ active: z.boolean() }));

    expect(array.parse('[1,2]')).toEqual([1, 2]);
    expect(array.safeParse('["1"]').success).toBe(false);
    expect(array.safeParse('').success).toBe(false);
    expect(object.parse({ active: true })).toEqual({ active: true });
    expect(() => object.parse('{active: true}')).toThrow(SyntaxError);
  });

  it('accepts JSON tuples, records, and intersections', (): void => {
    const tuple = getSchemaWithPreprocessor(z.tuple([z.string(), z.number()]));
    const record = getSchemaWithPreprocessor(z.record(z.number()));
    const intersection = getSchemaWithPreprocessor(
      z.intersection(
        z.object({ name: z.string() }),
        z.object({ rank: z.number() })
      )
    );

    expect(tuple.parse('["first",1]')).toEqual(['first', 1]);
    expect(record.parse('{"first":1}')).toEqual({ first: 1 });
    expect(intersection.parse('{"name":"first","rank":1}')).toEqual({
      name: 'first',
      rank: 1
    });
  });

  it('parses dates and lets the schema reject invalid or missing values', (): void => {
    const schema = getSchemaWithPreprocessor(z.date());

    expect(schema.parse('2026-01-02T00:00:00Z').toISOString()).toBe(
      '2026-01-02T00:00:00.000Z'
    );
    expect(schema.safeParse({ year: 2026 }).success).toBe(false);
    expect(schema.safeParse('invalid').success).toBe(false);
    expect(schema.safeParse(undefined).success).toBe(false);
  });

  it('handles absent values for optional, nullable, null, and undefined schemas', (): void => {
    const optional = getSchemaWithPreprocessor(z.number().optional());
    const nullable = getSchemaWithPreprocessor(z.number().nullable());
    const nullValue = getSchemaWithPreprocessor(z.null());

    expect(optional.parse(undefined)).toBeUndefined();
    expect(optional.parse('12')).toBe(12);
    expect(nullable.parse(undefined)).toBeNull();
    expect(nullable.parse('13')).toBe(13);
    expect(nullValue.parse(undefined)).toBeNull();
    expect(nullValue.safeParse('null').success).toBe(false);
    expect(
      getSchemaWithPreprocessor(z.undefined()).parse(undefined)
    ).toBeUndefined();
  });

  it('preprocesses values before applying defaults, checks, and transforms', (): void => {
    const defaultValue = getSchemaWithPreprocessor(z.number().default(5));
    const transformed = getSchemaWithPreprocessor(
      z
        .number()
        .positive()
        .transform((value): number => value * 2)
    );

    expect(defaultValue.parse(undefined)).toBe(5);
    expect(defaultValue.parse('6')).toBe(6);
    expect(transformed.parse('7')).toBe(14);
    expect(transformed.safeParse('-1').success).toBe(false);
  });

  it('converts numeric and boolean literals and preserves string and bigint literals', (): void => {
    expect(getSchemaWithPreprocessor(z.literal(2)).parse('2')).toBe(2);
    expect(getSchemaWithPreprocessor(z.literal(false)).parse('NO')).toBe(false);
    expect(getSchemaWithPreprocessor(z.literal('005')).parse('005')).toBe(
      '005'
    );
    expect(getSchemaWithPreprocessor(z.literal(5n)).parse(5n)).toBe(5n);
    expect(
      getSchemaWithPreprocessor(z.literal(5n)).safeParse('5').success
    ).toBe(false);
    expect(getSchemaWithPreprocessor(z.enum(['1', '2'])).parse('1')).toBe('1');
  });

  it('rejects schemas without a supported preprocessor', (): void => {
    expect(() =>
      getSchemaWithPreprocessor(z.union([z.string(), z.number()]))
    ).toThrow('Zod type not yet supported: "ZodUnion"');
    expect(() => getSchemaWithPreprocessor(z.symbol())).toThrow(
      'Zod type not supported: ZodSymbol'
    );
  });
});
