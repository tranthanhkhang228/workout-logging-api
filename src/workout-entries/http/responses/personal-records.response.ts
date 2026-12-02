import { ApiProperty } from '@nestjs/swagger';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';
import { RecordPeriodResponse } from './record-period.response';

export class PersonalRecordsResponse {
  @ApiProperty({ enum: WeightUnitEnum })
  unit: WeightUnitEnum;

  @ApiProperty({ type: RecordPeriodResponse })
  primary: RecordPeriodResponse;

  @ApiProperty({ type: RecordPeriodResponse, nullable: true })
  comparison: RecordPeriodResponse | null;
}
