import { BaseTable } from '~/libs/typeorm-migration/migrations/base.table';

const columnTypes = [
  ['real', 'real'],
  ['doublePrecision', 'double precision'],
  ['float', 'double precision'],
  ['float4', 'real'],
  ['float8', 'double precision'],
  ['time', 'time'],
  ['timetz', 'timetz'],
  ['timestamptz', 'timestamptz'],
  ['macaddr', 'macaddr'],
  ['inet', 'inet']
] as const;

const sequenceTypes = [
  ['increments', 'integer'],
  ['smallIncrements', 'smallint'],
  ['bigIncrements', 'bigint']
] as const;

describe('BaseTable', () => {
  it.each(columnTypes)(
    'registers %s columns as PostgreSQL %s',
    (method, type): void => {
      const table = new BaseTable();
      table[method]('value');
      table[method]('optionalValue', { isNullable: true });

      expect(table.getNewColumns()).toMatchObject([
        { name: 'value', type, isNullable: false },
        { name: 'optionalValue', type, isNullable: true }
      ]);
    }
  );

  it.each(sequenceTypes)(
    'registers %s as a generated %s primary key',
    (method, type): void => {
      const table = new BaseTable();
      const sequence = table[method]('sequence');
      const custom = new BaseTable()[method]('sequence', {
        comment: 'Import sequence'
      });

      expect(sequence.tableColumn).toMatchObject({
        name: 'sequence',
        type,
        isPrimary: true,
        isGenerated: true,
        generationStrategy: 'increment'
      });
      expect(table.getNewColumns()).toEqual([sequence.tableColumn]);
      expect(custom.tableColumn.comment).toBe('Import sequence');
    }
  );

  it('builds an integer primary key with a default or explicit name', (): void => {
    expect(new BaseTable().id().tableColumn).toMatchObject({
      name: 'id',
      type: 'integer',
      isPrimary: true,
      isGenerated: true,
      generationStrategy: 'increment'
    });
    expect(
      new BaseTable().id('legacyId', { comment: 'Legacy ID' }).tableColumn
    ).toMatchObject({
      name: 'legacyId',
      comment: 'Legacy ID'
    });
  });

  it('accepts enum values from arrays and keyed string objects', (): void => {
    const table = new BaseTable();
    table.enum('status', 'status_enum', ['draft', 'posted']);
    table.enum(
      'visibility',
      'visibility_enum',
      { Public: 'public', Private: 'private' },
      { default: "'private'" }
    );

    expect(table.getNewColumns()).toMatchObject([
      {
        name: 'status',
        type: 'enum',
        enumName: 'status_enum',
        enum: ['draft', 'posted']
      },
      {
        name: 'visibility',
        type: 'enum',
        enumName: 'visibility_enum',
        enum: ['public', 'private'],
        default: "'private'"
      }
    ]);
  });

  it('stores fixed-width character lengths as strings', (): void => {
    const table = new BaseTable();
    table.char('country', 3);
    table.char('optionalCountry', 3, { isNullable: true });

    expect(table.getNewColumns()).toMatchObject([
      { name: 'country', type: 'char', length: '3' },
      { name: 'optionalCountry', type: 'char', length: '3', isNullable: true }
    ]);
  });

  it('builds geography and geometry with their own SRID defaults and permits overrides', (): void => {
    const table = new BaseTable();
    table.geography('location', 'Point');
    table.geometry('route', 'LineString');
    table.geography('projectedLocation', 'Point', 4269, { isNullable: true });
    table.geometry('projectedRoute', 'LineString', 3857, { isNullable: true });

    expect(table.getNewColumns()).toMatchObject([
      {
        name: 'location',
        type: 'geography',
        spatialFeatureType: 'Point',
        srid: 4326
      },
      {
        name: 'route',
        type: 'geometry',
        spatialFeatureType: 'LineString',
        srid: 0
      },
      {
        name: 'projectedLocation',
        type: 'geography',
        srid: 4269,
        isNullable: true
      },
      { name: 'projectedRoute', type: 'geometry', srid: 3857, isNullable: true }
    ]);
  });
});
