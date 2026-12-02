import {
  DataSource,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
  TableIndex,
  TableUnique
} from 'typeorm';
import { BaseMigration } from '~/libs/typeorm-migration/migrations/base.migration';
import { BaseTable } from '~/libs/typeorm-migration/migrations/base.table';

class TestMigration extends BaseMigration {
  readonly runner = {
    dropColumn: jest
      .fn<Promise<void>, [string, string]>()
      .mockResolvedValue(undefined),
    addColumns: jest
      .fn<Promise<void>, [string, TableColumn[]]>()
      .mockResolvedValue(undefined),
    createIndex: jest
      .fn<Promise<void>, [string, TableIndex]>()
      .mockResolvedValue(undefined),
    createForeignKey: jest
      .fn<Promise<void>, [string, TableForeignKey]>()
      .mockResolvedValue(undefined)
  };

  run(): Promise<void> {
    return Promise.resolve();
  }

  rollback(): Promise<void> {
    return Promise.resolve();
  }
}

describe('BaseMigration sequential operations', () => {
  it('finishes column drops in order before adding columns or constraints', async (): Promise<void> => {
    const migration = new TestMigration();
    await migration.up(migration.runner as unknown as QueryRunner);
    let releaseFirst!: () => void;
    const first = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    migration.runner.dropColumn.mockImplementationOnce(
      (): Promise<void> => first
    );
    const result = migration.update('Example', (table): void => {
      table.dropColumn('old_first');
      table.dropColumn('old_second');
      table.string('new_column').index().foreign('Parent');
    });

    await new Promise<void>((resolve) => setImmediate(resolve));
    const dropsBeforeRelease = migration.runner.dropColumn.mock.calls.length;
    const addsBeforeRelease = migration.runner.addColumns.mock.calls.length;
    releaseFirst();
    await result;

    expect(dropsBeforeRelease).toBe(1);
    expect(addsBeforeRelease).toBe(0);
    expect(migration.runner.dropColumn.mock.calls).toEqual([
      ['Example', 'old_first'],
      ['Example', 'old_second']
    ]);
    expect(migration.runner.addColumns).toHaveBeenCalledTimes(1);
    expect(migration.runner.createIndex).toHaveBeenCalledWith(
      'Example',
      expect.objectContaining({
        name: 'Example-new_columnIndex',
        columnNames: ['new_column']
      })
    );
    expect(migration.runner.createForeignKey).toHaveBeenCalledWith(
      'Example',
      expect.objectContaining({
        columnNames: ['new_column'],
        referencedTableName: 'Parent'
      })
    );
    expect(
      migration.runner.dropColumn.mock.invocationCallOrder[1]
    ).toBeLessThan(migration.runner.addColumns.mock.invocationCallOrder[0]);
    expect(
      migration.runner.addColumns.mock.invocationCallOrder[0]
    ).toBeLessThan(migration.runner.createIndex.mock.invocationCallOrder[0]);
    expect(
      migration.runner.createIndex.mock.invocationCallOrder[0]
    ).toBeLessThan(
      migration.runner.createForeignKey.mock.invocationCallOrder[0]
    );
  });

  it('creates indexes sequentially in declaration order', async (): Promise<void> => {
    const migration = new TestMigration();
    await migration.up(migration.runner as unknown as QueryRunner);
    const table = new BaseTable();
    table.string('first').index();
    table.string('second').index();
    let releaseFirst!: () => void;
    const first = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    migration.runner.createIndex.mockImplementationOnce(
      (): Promise<void> => first
    );
    const result = migration.createIndex('Example', table);

    await new Promise<void>((resolve) => setImmediate(resolve));
    const callsBeforeRelease = migration.runner.createIndex.mock.calls.length;
    releaseFirst();
    await result;

    expect(callsBeforeRelease).toBe(1);
    expect(
      migration.runner.createIndex.mock.calls.map(
        ([, index]): string => index.name!
      )
    ).toEqual(['Example-firstIndex', 'Example-secondIndex']);
  });

  it('creates foreign keys sequentially in declaration order', async (): Promise<void> => {
    const migration = new TestMigration();
    await migration.up(migration.runner as unknown as QueryRunner);
    const table = new BaseTable();
    table.string('first').foreign('FirstParent');
    table.string('second').foreign('SecondParent');
    let releaseFirst!: () => void;
    const first = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    migration.runner.createForeignKey.mockImplementationOnce(
      (): Promise<void> => first
    );
    const result = migration.createForeignKeys('Example', table);

    await new Promise<void>((resolve) => setImmediate(resolve));
    const callsBeforeRelease =
      migration.runner.createForeignKey.mock.calls.length;
    releaseFirst();
    await result;

    expect(callsBeforeRelease).toBe(1);
    expect(
      migration.runner.createForeignKey.mock.calls.map(
        ([, key]): string => key.referencedTableName
      )
    ).toEqual(['FirstParent', 'SecondParent']);
  });

  it('stops after a failed drop without adding columns, indexes, or foreign keys', async (): Promise<void> => {
    const migration = new TestMigration();
    await migration.up(migration.runner as unknown as QueryRunner);
    const failure = new Error('drop_failed');
    migration.runner.dropColumn.mockRejectedValueOnce(failure);

    await expect(
      migration.update('Example', (table): void => {
        table.dropColumn('old_first');
        table.dropColumn('old_second');
        table.string('new_column').index().foreign('Parent');
      })
    ).rejects.toBe(failure);

    expect(migration.runner.dropColumn).toHaveBeenCalledTimes(1);
    expect(migration.runner.addColumns).not.toHaveBeenCalled();
    expect(migration.runner.createIndex).not.toHaveBeenCalled();
    expect(migration.runner.createForeignKey).not.toHaveBeenCalled();
  });
});

describe('BaseMigration schema operations', () => {
  const createRunner = (): QueryRunner =>
    new DataSource({ type: 'postgres' }).createQueryRunner();

  const startMigration = async (
    runner: QueryRunner
  ): Promise<TestMigration> => {
    const migration = new TestMigration();
    await migration.up(runner);
    return migration;
  };

  it('requires a query runner before executing schema operations', async (): Promise<void> => {
    await expect(new TestMigration().drop('Workout')).rejects.toThrow(
      'Migration query runner has not been initialized.'
    );
  });

  it('creates a TypeORM table before registering its indexes and foreign keys', async (): Promise<void> => {
    const runner = createRunner();
    const createTable = jest.spyOn(runner, 'createTable').mockResolvedValue();
    const createIndex = jest.spyOn(runner, 'createIndex').mockResolvedValue();
    const createForeignKey = jest
      .spyOn(runner, 'createForeignKey')
      .mockResolvedValue();
    const migration = await startMigration(runner);

    await migration.create('WorkoutEntry', (table): void => {
      table.primaryUuidV7();
      table.uuid('workoutId').index().foreign('Workout');
    });

    expect(createTable).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'WorkoutEntry',
        columns: [
          expect.objectContaining({
            name: 'id',
            isPrimary: true,
            default: 'uuidv7()'
          }),
          expect.objectContaining({ name: 'workoutId', type: 'uuid' })
        ]
      })
    );
    expect(createIndex).toHaveBeenCalledWith(
      'WorkoutEntry',
      expect.objectContaining({ columnNames: ['workoutId'] })
    );
    expect(createForeignKey).toHaveBeenCalledWith(
      'WorkoutEntry',
      expect.objectContaining({ referencedTableName: 'Workout' })
    );
    expect(createTable.mock.invocationCallOrder[0]).toBeLessThan(
      createIndex.mock.invocationCallOrder[0]
    );
    expect(createIndex.mock.invocationCallOrder[0]).toBeLessThan(
      createForeignKey.mock.invocationCallOrder[0]
    );
  });

  it('can add an index to an existing column without adding columns', async (): Promise<void> => {
    const runner = createRunner();
    const addColumns = jest.spyOn(runner, 'addColumns').mockResolvedValue();
    const createIndex = jest.spyOn(runner, 'createIndex').mockResolvedValue();
    const migration = await startMigration(runner);

    await migration.update('Workout', (table): void =>
      table.addIndexAlreadyColumn('ownerId')
    );

    expect(addColumns).not.toHaveBeenCalled();
    expect(createIndex).toHaveBeenCalledWith(
      'Workout',
      expect.objectContaining({
        name: 'Workout-ownerIdIndex',
        columnNames: ['ownerId']
      })
    );
  });

  it('uses the runner passed to down when rolling back', async (): Promise<void> => {
    const migration = await startMigration(createRunner());
    const rollbackRunner = createRunner();
    const query = jest
      .spyOn(rollbackRunner, 'query')
      .mockResolvedValue(undefined);
    const revert = jest
      .spyOn(migration, 'rollback')
      .mockImplementation(
        (): Promise<void> => migration.execute('DROP VIEW "WorkoutSummary"')
      );

    await migration.down(rollbackRunner);

    expect(revert).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith('DROP VIEW "WorkoutSummary"');
  });

  it('checks schema existence and only drops an existing table', async (): Promise<void> => {
    const runner = createRunner();
    const hasTable = jest
      .spyOn(runner, 'hasTable')
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    const hasColumn = jest.spyOn(runner, 'hasColumn').mockResolvedValue(true);
    const dropTable = jest.spyOn(runner, 'dropTable').mockResolvedValue();
    const migration = await startMigration(runner);

    await expect(migration.hasTable('Workout')).resolves.toBe(true);
    await expect(migration.hasColumn('Workout', 'ownerId')).resolves.toBe(true);
    await migration.dropIfExists('Missing');
    await migration.dropIfExists('Workout');
    await migration.drop('WorkoutBackup');

    expect(hasColumn).toHaveBeenCalledWith('Workout', 'ownerId');
    expect(hasTable.mock.calls).toEqual([
      ['Workout'],
      ['Missing'],
      ['Workout']
    ]);
    expect(dropTable.mock.calls).toEqual([['Workout'], ['WorkoutBackup']]);
  });

  it('keeps the default unique constraint name consistent across creation and removal', async (): Promise<void> => {
    const runner = createRunner();
    const createUnique = jest
      .spyOn(runner, 'createUniqueConstraint')
      .mockResolvedValue();
    const dropUnique = jest
      .spyOn(runner, 'dropUniqueConstraint')
      .mockResolvedValue();
    const migration = await startMigration(runner);
    const table = new Table({ name: 'Workout' });
    const named = new TableUnique({
      name: 'workout-label',
      columnNames: ['label']
    });

    await migration.createUnique(table, 'code');
    await migration.createUnique('Workout', 'label', 'workout-label');
    await migration.dropUniqueColumn('Workout', 'code');
    await migration.dropUnique(table, named);

    expect(createUnique).toHaveBeenNthCalledWith(
      1,
      table,
      expect.objectContaining({
        name: 'Workout-codeUnique',
        columnNames: ['code']
      })
    );
    expect(createUnique).toHaveBeenNthCalledWith(2, 'Workout', named);
    expect(dropUnique.mock.calls).toEqual([
      ['Workout', 'Workout-codeUnique'],
      [table, named]
    ]);
  });

  it('forwards table renames and column changes with their original descriptors', async (): Promise<void> => {
    const runner = createRunner();
    const renameTable = jest.spyOn(runner, 'renameTable').mockResolvedValue();
    const renameColumn = jest.spyOn(runner, 'renameColumn').mockResolvedValue();
    const changeColumn = jest.spyOn(runner, 'changeColumn').mockResolvedValue();
    const migration = await startMigration(runner);
    const table = new Table({ name: 'Workout' });
    const replacement = new TableColumn({ name: 'title', type: 'varchar' });

    await migration.rename(table, 'WorkoutArchive');
    await migration.renameColumn('WorkoutArchive', 'name', 'title');
    await migration.changeColumn('WorkoutArchive', 'title', replacement);

    expect(renameTable).toHaveBeenCalledWith(table, 'WorkoutArchive');
    expect(renameColumn).toHaveBeenCalledWith(
      'WorkoutArchive',
      'name',
      'title'
    );
    expect(changeColumn).toHaveBeenCalledWith(
      'WorkoutArchive',
      'title',
      replacement
    );
  });

  it('forwards removals with the original column and constraint descriptors', async (): Promise<void> => {
    const runner = createRunner();
    const dropColumn = jest.spyOn(runner, 'dropColumn').mockResolvedValue();
    const dropColumns = jest.spyOn(runner, 'dropColumns').mockResolvedValue();
    const dropIndex = jest.spyOn(runner, 'dropIndex').mockResolvedValue();
    const dropForeign = jest
      .spyOn(runner, 'dropForeignKey')
      .mockResolvedValue();
    const migration = await startMigration(runner);
    const table = new Table({ name: 'Workout' });
    const index = new TableIndex({
      name: 'Workout-titleIndex',
      columnNames: ['title']
    });

    await migration.dropColumn(table, 'note');
    await migration.dropColumns(table, ['shortTitle', 'longTitle']);
    await migration.dropIndex(table, index);
    await migration.dropForeign(table, 'FK_Workout_ownerId_User');

    expect(dropColumn).toHaveBeenCalledWith(table, 'note');
    expect(dropColumns).toHaveBeenCalledWith(table, [
      'shortTitle',
      'longTitle'
    ]);
    expect(dropIndex).toHaveBeenCalledWith(table, index);
    expect(dropForeign).toHaveBeenCalledWith(table, 'FK_Workout_ownerId_User');
  });
});
