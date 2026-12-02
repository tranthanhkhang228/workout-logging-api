import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

export const getCurrentUnixTimestamp = (): number =>
  Math.floor(Date.now() / 1000);

export const unixTimestampToDate = (value: number): Date =>
  new Date(value * 1000);

export const toIsoDate = (value: string): string =>
  dayjs(value, ['YYYY-MM-DD', 'M/D/YYYY']).format('YYYY-MM-DD');

export const toSortableDate = (value: string): number => {
  const [month, day, year] = value.split('/').map(Number);

  return year * 10000 + month * 100 + day;
};

export const formatTimestampToIso = (
  timestamp: number | null | undefined
): string =>
  timestamp ? new Date(timestamp * 1000).toISOString().slice(0, 10) : '';
