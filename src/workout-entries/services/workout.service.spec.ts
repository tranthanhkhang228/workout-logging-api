import { ConflictException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { WorkoutEntryEntity } from '../entities/workout-entry.entity';
import { WorkoutSetEntity } from '../entities/workout-set.entity';
import { WeightUnitEnum } from '../enums/weight-unit.enum';
import { HistoryQuery } from '../http/dto/history.query';
import { RecordsQuery } from '../http/dto/records.query';
import { PersonalRecordRepository } from '../repositories/personal-record.repository';
import { WorkoutEntryRepository } from '../repositories/workout-entry.repository';
import { WorkoutAssertionService } from './workout.assertion.service';
import { WorkoutServiceHelper } from './workout.service.helper';
import { WorkoutService } from './workout.service';

describe('WorkoutService', () => {
  const dataSource = new DataSource({ type: 'postgres' });
  const entries = new WorkoutEntryRepository(
    WorkoutEntryEntity,
    dataSource.manager
  );
  const records = new PersonalRecordRepository(
    WorkoutSetEntity,
    dataSource.manager
  );
  const helper = new WorkoutServiceHelper();
  const service = new WorkoutService(
    dataSource,
    entries,
    records,
    new WorkoutAssertionService(),
    helper
  );

  afterEach(() => jest.restoreAllMocks());

  it('checks the date lock with the transaction manager before any write', async () => {
    jest.spyOn(helper, 'resolveLogDate').mockReturnValue(0);
    const transaction = jest
      .spyOn(dataSource, 'transaction')
      .mockImplementation((_isolation, callback) =>
        callback(dataSource.manager)
      );
    const lock = jest.spyOn(entries, 'tryLockDate').mockResolvedValue(false);
    const repository = jest.spyOn(dataSource.manager, 'getRepository');
    await expect(
      service.log('client', { date: '01/01/1970', entries: [] }, 'UTC')
    ).rejects.toBeInstanceOf(ConflictException);
    expect(transaction).toHaveBeenCalledWith(
      'READ COMMITTED',
      expect.any(Function)
    );
    expect(lock).toHaveBeenCalledWith(dataSource.manager, 'client', 0);
    expect(repository).not.toHaveBeenCalled();
  });

  it('forwards filters and pagination and attaches an empty history message', async () => {
    const history = jest
      .spyOn(entries, 'history')
      .mockResolvedValue({ items: [], nextCursor: null });
    const filters: HistoryQuery = { from: 0 };
    await expect(
      service.history('client', filters, { limit: 5 })
    ).resolves.toEqual({
      items: [],
      nextCursor: null,
      message: 'no_workout_entries_found'
    });
    expect(history).toHaveBeenCalledWith('client', filters, { limit: 5 });
  });

  it('maps record periods by their tags and retains a comparison that starts at zero', async () => {
    const winner = { value: 2, weight: 2, reps: 1, date: 0, entryId: 'entry' };
    const recordsQuery = jest.spyOn(records, 'records').mockResolvedValue([
      {
        period: 2,
        heaviestSet: winner,
        highestVolumeSet: null,
        bestEstimatedOneRepMax: null
      }
    ]);
    const filters: RecordsQuery = {
      exerciseName: 'Deadlift',
      unit: WeightUnitEnum.Stone,
      from: 1,
      compareFrom: 0,
      compareTo: 1
    };
    await expect(service.records('client', filters)).resolves.toMatchObject({
      unit: WeightUnitEnum.Stone,
      primary: {
        from: 1,
        heaviestSet: null,
        message: 'no_personal_records_found'
      },
      comparison: { from: 0, to: 1, heaviestSet: winner, message: null }
    });
    expect(recordsQuery).toHaveBeenCalledWith('client', filters);
  });
});
