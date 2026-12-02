import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
  TableIndex,
  TableUnique
} from 'typeorm';
import { BaseTable } from './base.table';

const forEachSequential = <Value>(
  items: readonly Value[],
  action: (item: Value) => Promise<void>
): Promise<void> =>
  items.reduce(
    (previous, item): Promise<void> =>
      previous.then((): Promise<void> => action(item)),
    Promise.resolve()
  );

export abstract class BaseMigration implements MigrationInterface {
  private queryRunnerInstance: QueryRunner | null = null;

  async create(
    tableName: string,
    callback: (table: BaseTable) => void
  ): Promise<void> {
    const table = new BaseTable();
    callback(table);
    const newTable = new Table();
    newTable.name = tableName;
    newTable.columns = table.getNewColumns();
    await this.queryRunner.createTable(newTable);
    await this.createIndex(tableName, table);
    await this.createForeignKeys(tableName, table);
  }

  async update(
    tableName: string,
    callback: (table: BaseTable) => void
  ): Promise<void> {
    const table = new BaseTable();
    callback(table);

    await forEachSequential(
      table.columnToDeletes,
      (column): Promise<void> => this.queryRunner.dropColumn(tableName, column)
    );

    if (table.getNewColumns().length > 0) {
      await this.queryRunner.addColumns(tableName, table.getNewColumns());
    }

    await this.createIndex(tableName, table);
    await this.createForeignKeys(tableName, table);
  }

  async up(queryRunner: QueryRunner): Promise<void> {
    this.queryRunnerInstance = queryRunner;
    await this.run();
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.queryRunnerInstance = queryRunner;
    await this.rollback();
  }

  async execute(query: string): Promise<void> {
    await this.queryRunner.query(query);
  }

  async drop(table: Table | string): Promise<void> {
    await this.queryRunner.dropTable(table);
  }

  async createForeignKeys(tableName: string, table: BaseTable): Promise<void> {
    await forEachSequential(
      table.getForeignKeys(),
      (column): Promise<void> =>
        this.queryRunner.createForeignKey(tableName, column)
    );
  }

  async createIndex(tableName: string, table: BaseTable): Promise<void> {
    await forEachSequential(
      table.getIndexColumns(),
      (column): Promise<void> => {
        const index = new TableIndex({
          name: `${tableName}-${column.name}Index`,
          columnNames: [column.name]
        });
        return this.queryRunner.createIndex(tableName, index);
      }
    );
  }

  protected get queryRunner(): QueryRunner {
    if (!this.queryRunnerInstance) {
      throw new Error('Migration query runner has not been initialized.');
    }

    return this.queryRunnerInstance;
  }

  async dropIfExists(table: Table | string): Promise<void> {
    if (await this.queryRunner.hasTable(table)) {
      await this.queryRunner.dropTable(table);
    }
  }

  async hasTable(tableName: string): Promise<boolean> {
    return this.queryRunner.hasTable(tableName);
  }

  async hasColumn(tableName: string, columnName: string): Promise<boolean> {
    return this.queryRunner.hasColumn(tableName, columnName);
  }

  async rename(
    oldTableOrName: Table | string,
    newTableName: string
  ): Promise<void> {
    await this.queryRunner.renameTable(oldTableOrName, newTableName);
  }

  async createUnique(
    table: Table | string,
    columnName: string,
    name?: string
  ): Promise<void> {
    await this.queryRunner.createUniqueConstraint(
      table,
      new TableUnique({
        name: name || `${this.getTableName(table)}-${columnName}Unique`,
        columnNames: [columnName]
      })
    );
  }

  async dropUnique(
    table: Table | string,
    uniqueOrName: TableUnique
  ): Promise<void> {
    await this.queryRunner.dropUniqueConstraint(table, uniqueOrName);
  }

  async dropUniqueColumn(
    table: Table | string,
    columnName: string
  ): Promise<void> {
    await this.queryRunner.dropUniqueConstraint(
      table,
      `${this.getTableName(table)}-${columnName}Unique`
    );
  }

  async renameColumn(
    table: Table | string,
    oldColumnName: string,
    newColumnName: string
  ): Promise<void> {
    await this.queryRunner.renameColumn(table, oldColumnName, newColumnName);
  }

  async changeColumn(
    table: Table | string,
    oldColumn: TableColumn | string,
    newColumn: TableColumn
  ): Promise<void> {
    await this.queryRunner.changeColumn(table, oldColumn, newColumn);
  }

  async dropColumn(table: Table | string, columnName: string): Promise<void> {
    await this.queryRunner.dropColumn(table, columnName);
  }

  async dropColumns(
    table: Table | string,
    columnNames: string[]
  ): Promise<void> {
    await this.queryRunner.dropColumns(table, columnNames);
  }

  async dropIndex(
    table: Table | string,
    index: TableIndex | string
  ): Promise<void> {
    await this.queryRunner.dropIndex(table, index);
  }

  async dropForeign(
    table: Table | string,
    foreignKeyOrName: TableForeignKey | string
  ): Promise<void> {
    await this.queryRunner.dropForeignKey(table, foreignKeyOrName);
  }

  private getTableName(table: Table | string): string {
    return typeof table === 'string' ? table : table.name;
  }

  abstract run(): Promise<void>;
  abstract rollback(): Promise<void>;
}
