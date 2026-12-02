import { RecordPeriodResponse } from '~/workout-entries/http/responses/record-period.response';

export type RecordPeriodResult = Omit<
  RecordPeriodResponse,
  'from' | 'to' | 'message'
> & {
  period: number;
};
