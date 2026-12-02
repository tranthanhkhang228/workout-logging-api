import { TableColumn, TableForeignKey } from 'typeorm';

export class BaseColumn {
  isIndex = false;

  foreignKeys: TableForeignKey[] = [];

  constructor(public tableColumn: TableColumn) {}

  length(length: number): this {
    this.tableColumn.length = length as unknown as string;
    return this;
  }

  nullable(): this {
    this.tableColumn.isNullable = true;
    return this;
  }

  unique(): this {
    this.tableColumn.isUnique = true;
    return this;
  }

  index(): this {
    this.isIndex = true;
    return this;
  }

  default(value: unknown): this {
    this.tableColumn.default = value;
    return this;
  }

  autoIncrement(): this {
    this.tableColumn.isGenerated = true;
    this.tableColumn.generationStrategy = 'increment';
    return this;
  }

  useCurrent(): this {
    this.tableColumn.default = 'now()';
    return this;
  }

  comment(comment: string): this {
    this.tableColumn.comment = comment;
    return this;
  }

  foreign(
    table: string,
    column = 'id',
    onDelete = 'CASCADE',
    onUpdate = 'CASCADE'
  ): void {
    this.foreignKeys.push(
      new TableForeignKey({
        columnNames: [this.tableColumn.name],
        referencedTableName: table,
        referencedColumnNames: [column],
        onDelete,
        onUpdate
      })
    );
  }
}
