import { TableColumn, TableForeignKey } from 'typeorm';
import { TableColumnOptions } from 'typeorm/schema-builder/options/TableColumnOptions';
import { BaseColumn } from './base.column';

export class BaseTableCore {
  protected columns: BaseColumn[] = [];

  protected changeIndexColumns: string[] = [];

  columnToDeletes: string[] = [];

  getNewColumns(): TableColumn[] {
    return this.columns.map((column) => column.tableColumn);
  }

  dropColumn(columnName: string): void {
    this.columnToDeletes.push(columnName);
  }

  getIndexColumns(): TableColumn[] {
    return this.columns
      .filter((column) => column.isIndex)
      .map((column) => column.tableColumn)
      .concat(
        this.changeIndexColumns.map(
          (column) => new TableColumn({ name: column, type: null as never })
        )
      );
  }

  getForeignKeys(): TableForeignKey[] {
    const foreignKeys: TableForeignKey[] = [];

    for (const column of this.columns) {
      foreignKeys.push(...column.foreignKeys);
    }

    return foreignKeys;
  }

  protected getColumnValue(
    initOptions: TableColumnOptions,
    options?: Partial<TableColumnOptions>
  ): BaseColumn {
    return new BaseColumn(new TableColumn({ ...initOptions, ...options }));
  }

  bytea(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'bytea' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  string(
    name: string,
    length = 255,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'character varying', length: length as unknown as string },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  tsvector(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'tsvector' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  text(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'text' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  strings(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'character varying', isArray: true },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  uuid(
    name = 'id',
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'uuid' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  uuids(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'uuid', isArray: true },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  primaryUuid(
    name = 'id',
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'uuid', isPrimary: true, default: 'uuid_generate_v4()' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  primaryUuidV7(
    name = 'id',
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'uuid', isPrimary: true, default: 'uuidv7()' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  integer(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'integer' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  smallint(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'smallint' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  bigint(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'bigint' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  integers(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'integer[]' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  double(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'double precision' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  timestamp(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'timestamp' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  date(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'date' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  numeric(name: string, options?: Partial<TableColumnOptions>): BaseColumn {
    const column = this.getColumnValue({ name, type: 'numeric' }, options);
    this.columns.push(column);
    return column;
  }

  decimal(
    name: string,
    precision = 10,
    scale = 2,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'decimal', precision, scale },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  boolean(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'boolean' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  jsonb(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'jsonb' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  json(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'json' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  baseTime(): void {
    this.createdAt();
    this.updatedAt();
  }

  createdAt(): BaseColumn {
    const column = this.getColumnValue({
      type: 'timestamptz',
      name: 'createdAt',
      default: 'now()'
    });
    this.columns.push(column);
    return column;
  }

  updatedAt(): BaseColumn {
    const column = this.getColumnValue({
      type: 'timestamptz',
      name: 'updatedAt',
      default: 'now()'
    });
    this.columns.push(column);
    return column;
  }

  deletedAt(): BaseColumn {
    const column = this.getColumnValue({
      type: 'timestamptz',
      name: 'deletedAt',
      isNullable: true
    });
    this.columns.push(column);
    return column;
  }

  addIndexAlreadyColumn(columnName: string): void {
    this.changeIndexColumns.push(columnName);
  }
}
