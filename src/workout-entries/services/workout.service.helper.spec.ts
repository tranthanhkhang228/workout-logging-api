import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { WorkoutEntryEntity } from '../entities/workout-entry.entity';
import { WorkoutSetEntity } from '../entities/workout-set.entity';
import { WeightUnitEnum } from '../enums/weight-unit.enum';
import { WorkoutServiceHelper } from './workout.service.helper';

describe('WorkoutServiceHelper', () => {
  const helper = new WorkoutServiceHelper();

  beforeAll(() => {
    dayjs.extend(utc);
    dayjs.extend(timezone);
  });

  it.each([
    ['0', WeightUnitEnum.Lb, '0'],
    ['2.75', WeightUnitEnum.Kg, '2.75'],
    ['0.123456789012345', WeightUnitEnum.Lb, '0.05599905752069952780765'],
    ['1.5', WeightUnitEnum.Stone, '9.52543977']
  ])('normalizes %s %s to %s kg', (weight, unit, expected) => {
    expect(helper.weightInKilograms(weight, unit)).toBe(expected);
  });

  it.each([
    ['01/01/1970', 'UTC', '1970-01-01T00:00:00Z'],
    ['02/29/2024', 'Asia/Bangkok', '2024-02-28T17:00:00Z'],
    ['03/10/2024', 'America/New_York', '2024-03-10T05:00:00Z'],
    ['03/11/2024', 'America/New_York', '2024-03-11T04:00:00Z'],
    ['12/31/2100', 'UTC', '2100-12-31T00:00:00Z']
  ])(
    'resolves %s in %s to the start of that local day',
    (date, zone, expected) => {
      expect(helper.resolveLogDate(date, zone)).toBe(
        Date.parse(expected) / 1000
      );
    }
  );

  it.each([
    ['12/30/2011', 'Pacific/Apia'],
    ['01/01/1970', 'Asia/Bangkok'],
    ['01/01/2101', 'UTC']
  ])(
    'rejects the skipped or out-of-range local date %s in %s',
    (date, zone) => {
      expect(() => helper.resolveLogDate(date, zone)).toThrow(
        'invalid_workout_date'
      );
    }
  );

  it('returns only response fields and serializes stored numeric values', () => {
    const set = Object.assign(new WorkoutSetEntity(), {
      id: 'internal',
      position: 0,
      reps: 8,
      weight: '2.000',
      unit: WeightUnitEnum.Stone,
      weightKg: '12.70058636'
    });
    const entry = Object.assign(new WorkoutEntryEntity(), {
      id: 'entry',
      userId: 'user',
      date: 0,
      exerciseName: 'Deadlift',
      muscleGroup: null,
      createdAt: 5,
      sets: [set]
    });
    expect(helper.entryResponse(entry)).toEqual({
      id: 'entry',
      userId: 'user',
      date: 0,
      exerciseName: 'Deadlift',
      muscleGroup: null,
      sets: [{ reps: 8, weight: 2, unit: 'st', weightKg: 12.70058636 }]
    });
  });

  it('retains a zero bound and returns null metrics for an empty period', () => {
    expect(helper.recordPeriod({ from: 0 })).toEqual({
      from: 0,
      to: null,
      heaviestSet: null,
      highestVolumeSet: null,
      bestEstimatedOneRepMax: null,
      message: 'no_personal_records_found'
    });
  });

  it('preserves the supplied winners and omits internal period metadata', () => {
    const winner = {
      value: 40,
      weight: 40,
      reps: 1,
      date: 0,
      entryId: 'entry'
    };
    expect(
      helper.recordPeriod(
        { to: 1 },
        {
          period: 1,
          heaviestSet: winner,
          highestVolumeSet: winner,
          bestEstimatedOneRepMax: winner
        }
      )
    ).toEqual({
      from: null,
      to: 1,
      heaviestSet: winner,
      highestVolumeSet: winner,
      bestEstimatedOneRepMax: winner,
      message: null
    });
  });
});
