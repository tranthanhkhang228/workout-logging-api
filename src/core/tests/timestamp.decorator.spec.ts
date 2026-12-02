import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  MAX_UNIX_TIMESTAMP,
  MIN_UNIX_TIMESTAMP
} from '~/core/constants/date.constant';
import {
  IsLaterThan,
  QueryTimestamp,
  Timestamp
} from '~/core/decorators/timestamp.decorator';

class TimestampInput {
  @Timestamp()
  timestamp!: number;
}

class TimestampQuery {
  @QueryTimestamp()
  timestamp!: number;
}

class TimestampRange {
  @Timestamp()
  from!: number;

  @Timestamp()
  @IsLaterThan('from')
  to!: number;
}

describe('Timestamp', () => {
  it.each([MIN_UNIX_TIMESTAMP, 1764619200, MAX_UNIX_TIMESTAMP])(
    'accepts whole seconds %j',
    (timestamp) => {
      expect(
        validateSync(plainToInstance(TimestampInput, { timestamp }))
      ).toEqual([]);
    }
  );

  it.each([
    undefined,
    null,
    '1764619200',
    0.5,
    -1,
    MAX_UNIX_TIMESTAMP + 1,
    Number.MAX_SAFE_INTEGER,
    Number.POSITIVE_INFINITY
  ])('rejects invalid timestamps %j', (timestamp) => {
    const result = validateSync(plainToInstance(TimestampInput, { timestamp }));
    expect(result).toMatchObject([
      {
        property: 'timestamp',
        constraints: {
          isUnixTimestamp: `timestamp must be a Unix timestamp in whole seconds between ${MIN_UNIX_TIMESTAMP} and ${MAX_UNIX_TIMESTAMP}`
        }
      }
    ]);
  });
});

describe('QueryTimestamp', () => {
  it.each(['0', '1764619200', String(MAX_UNIX_TIMESTAMP)])(
    'converts %s into whole Unix seconds',
    (timestamp) => {
      const input = plainToInstance(TimestampQuery, { timestamp });
      expect(input.timestamp).toBe(Number(timestamp));
      expect(validateSync(input)).toEqual([]);
    }
  );

  it.each([['-1'], ['4.0'], ['4e1'], [' 4 '], [''], [['1', '2']]])(
    'rejects unsupported query values %j',
    (timestamp) => {
      const input = plainToInstance(TimestampQuery, { timestamp });
      const errors = validateSync(input);
      expect(errors).toHaveLength(1);
      expect(errors[0].property).toBe('timestamp');
      expect(errors[0].constraints?.isUnixTimestamp).toContain(
        'timestamp must be a Unix timestamp'
      );
    }
  );

  it('leaves already parsed values available for validation', () => {
    const input = plainToInstance(TimestampQuery, { timestamp: 42 });
    expect(input.timestamp).toBe(42);
    expect(validateSync(input)).toEqual([]);
  });
});

describe('IsLaterThan', () => {
  it('accepts an end strictly after the start', () => {
    expect(
      validateSync(plainToInstance(TimestampRange, { from: 4, to: 5 }))
    ).toEqual([]);
  });

  it.each([3, 4])('rejects an end at %s when the start is 4', (to) => {
    expect(
      validateSync(plainToInstance(TimestampRange, { from: 4, to }))
    ).toMatchObject([
      {
        property: 'to',
        constraints: { isLaterThan: 'from must precede to' }
      }
    ]);
  });

  it.each([
    ['from', { from: '4', to: 5 }],
    ['to', { from: 4, to: '5' }]
  ])('delegates an invalid %s to timestamp validation', (property, range) => {
    const errors = validateSync(plainToInstance(TimestampRange, range));
    expect(errors).toHaveLength(1);
    expect(errors[0].property).toBe(property);
    expect(Object.keys(errors[0].constraints ?? {})).toEqual([
      'isUnixTimestamp'
    ]);
  });
});
