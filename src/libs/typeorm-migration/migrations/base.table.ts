import { TableColumnOptions } from 'typeorm/schema-builder/options/TableColumnOptions';
import { BaseColumn } from './base.column';
import { BaseTableCore } from './base.table.core';

export class BaseTable extends BaseTableCore {
  enum(
    name: string,
    enumName: string,
    enumValues: Record<string, string> | string[],
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const values = Array.isArray(enumValues)
      ? enumValues
      : Object.values(enumValues);
    const column = this.getColumnValue(
      {
        name,
        type: 'enum',
        enumName,
        enum: values
      },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  id(name = 'id', options: Partial<TableColumnOptions> = {}): BaseColumn {
    const column = this.getColumnValue(
      {
        name,
        type: 'integer',
        isPrimary: true,
        isGenerated: true,
        generationStrategy: 'increment'
      },
      options
    );
    this.columns.push(column);
    return column;
  }

  char(
    name: string,
    length: number,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      {
        name,
        type: 'char',
        length: length.toString()
      },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  increments(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      {
        name,
        type: 'integer',
        isPrimary: true,
        isGenerated: true,
        generationStrategy: 'increment'
      },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  smallIncrements(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      {
        name,
        type: 'smallint',
        isPrimary: true,
        isGenerated: true,
        generationStrategy: 'increment'
      },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  bigIncrements(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      {
        name,
        type: 'bigint',
        isPrimary: true,
        isGenerated: true,
        generationStrategy: 'increment'
      },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  real(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'real' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  doublePrecision(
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

  float(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    return this.doublePrecision(name, options);
  }

  float4(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    return this.real(name, options);
  }

  float8(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    return this.doublePrecision(name, options);
  }

  time(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'time' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  timetz(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'timetz' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  timestamptz(
    name: string,
    options: Partial<TableColumnOptions> | null = null
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'timestamptz' },
      options ?? undefined
    );
    this.columns.push(column);
    return column;
  }

  geography(
    name: string,
    spatialFeatureType: string,
    srid = 4326,
    options?: Partial<TableColumnOptions>
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'geography', spatialFeatureType, srid },
      options
    );
    this.columns.push(column);
    return column;
  }

  geometry(
    name: string,
    spatialFeatureType: string,
    srid = 0,
    options?: Partial<TableColumnOptions>
  ): BaseColumn {
    const column = this.getColumnValue(
      { name, type: 'geometry', spatialFeatureType, srid },
      options
    );
    this.columns.push(column);
    return column;
  }

  macaddr(name: string, options?: Partial<TableColumnOptions>): BaseColumn {
    const column = this.getColumnValue({ name, type: 'macaddr' }, options);
    this.columns.push(column);
    return column;
  }

  inet(name: string, options?: Partial<TableColumnOptions>): BaseColumn {
    const column = this.getColumnValue({ name, type: 'inet' }, options);
    this.columns.push(column);
    return column;
  }
}
