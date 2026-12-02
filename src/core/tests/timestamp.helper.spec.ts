import {
  formatTimestampToIso,
  getCurrentUnixTimestamp,
  toIsoDate,
  toSortableDate,
  unixTimestampToDate
} from '~/core/helpers/timestamp.helper';

describe('timestamp helpers', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rounds down the current epoch milliseconds to whole seconds', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1764619200999);

    expect(getCurrentUnixTimestamp()).toBe(1764619200);
  });

  it('converts whole seconds to a Date around the Unix epoch', () => {
    expect(unixTimestampToDate(-1)).toEqual(
      new Date('1969-12-31T23:59:59.000Z')
    );
    expect(unixTimestampToDate(0)).toEqual(
      new Date('1970-01-01T00:00:00.000Z')
    );
    expect(unixTimestampToDate(1)).toEqual(
      new Date('1970-01-01T00:00:01.000Z')
    );
  });

  it.each(['2/9/2024', '02/09/2024', '2024-02-09'])(
    'converts %s to a padded ISO date',
    (date) => {
      expect(toIsoDate(date)).toBe('2024-02-09');
    }
  );

  it.each([
    ['12/31/2023', 20231231],
    ['01/01/2024', 20240101],
    ['02/29/2024', 20240229]
  ])('converts %s to the numeric date used for sorting', (date, result) => {
    expect(toSortableDate(date)).toBe(result);
  });

  it.each([
    [86399, '1970-01-01'],
    [86400, '1970-01-02'],
    [-1, '1969-12-31']
  ])('formats timestamp %s as a UTC date', (timestamp, result) => {
    expect(formatTimestampToIso(timestamp)).toBe(result);
  });

  it.each([null, undefined])(
    'formats absent timestamp %j as an empty string',
    (timestamp) => {
      expect(formatTimestampToIso(timestamp)).toBe('');
    }
  );
});
