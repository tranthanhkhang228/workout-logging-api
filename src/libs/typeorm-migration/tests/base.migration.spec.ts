import { QueryRunner, TableColumn, TableForeignKey, TableIndex } from 'typeorm';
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
