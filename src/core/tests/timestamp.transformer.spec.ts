import { TimestampTransformer } from '~/core/transformers/timestamp.transformer';

describe('TimestampTransformer', () => {
  const transformer = new TimestampTransformer();
  const timestamp = 1764619200;
  const date = new Date(timestamp * 1000);

  it.each([undefined, null])('preserves %j in both directions', (value) => {
    expect(transformer.to(value)).toBe(value);
    expect(transformer.from(value)).toBe(value);
  });

  it('converts whole seconds to a Date and keeps existing Date instances', () => {
    expect(transformer.to(timestamp)).toEqual(date);
    expect(transformer.to(0)).toEqual(new Date(0));
    expect(transformer.to(date)).toBe(date);
  });

  it('reads dates, timestamp strings and epoch milliseconds as whole Unix seconds', () => {
    expect(transformer.from(date)).toBe(timestamp);
    expect(transformer.from(date.toISOString())).toBe(timestamp);
    expect(transformer.from(date.getTime())).toBe(timestamp);
  });

  it('rounds database timestamps to the nearest second', () => {
    expect(transformer.from(date.getTime() + 499)).toBe(timestamp);
    expect(transformer.from(date.getTime() + 500)).toBe(timestamp + 1);
  });
});
