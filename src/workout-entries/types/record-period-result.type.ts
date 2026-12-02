import { RecordPeriodResponse } from '../http/responses/record-period.response';

export type RecordPeriodResult = Omit<
  RecordPeriodResponse,
  'from' | 'to' | 'message'
> & {
  period: number;
};
