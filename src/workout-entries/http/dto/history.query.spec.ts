import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { HistoryQuery } from './history.query';

describe('HistoryQuery', () => {
  it('allows both literal matching characters and the shared pagination fields', () => {
    const dto = plainToInstance(HistoryQuery, {
      exerciseName: '100%_\\',
      muscleGroup: 'Chest',
      limit: '2',
      after: 'cursor'
    });
    expect(
      validateSync(dto, { whitelist: true, forbidNonWhitelisted: true })
    ).toEqual([]);
  });

  it('rejects empty filters and a unit override', () => {
    const dto = plainToInstance(HistoryQuery, {
      exerciseName: '',
      muscleGroup: '',
      unit: 'kg'
    });
    expect(
      validateSync(dto, { whitelist: true, forbidNonWhitelisted: true }).map(
        (error) => error.property
      )
    ).toEqual(expect.arrayContaining(['exerciseName', 'muscleGroup', 'unit']));
  });
});
