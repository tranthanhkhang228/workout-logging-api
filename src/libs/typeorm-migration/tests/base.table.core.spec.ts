import { BaseTableCore } from '~/libs/typeorm-migration/migrations/base.table.core';

const columnTypes = [
  ['bytea', 'bytea', false],
  ['tsvector', 'tsvector', false],
  ['text', 'text', false],
  ['strings', 'character varying', true],
  ['uuids', 'uuid', true],
  ['integer', 'integer', false],
  ['smallint', 'smallint', false],
  ['bigint', 'bigint', false],
  ['integers', 'integer[]', false],
  ['double', 'double precision', false],
  ['timestamp', 'timestamp', false],
  ['date', 'date', false],
  ['numeric', 'numeric', false],
  ['boolean', 'boolean', false],
  ['jsonb', 'jsonb', false],
  ['json', 'json', false]
] as const;

describe('BaseTableCore', () => {
  it.each(columnTypes)(
    'registers %s columns as PostgreSQL %s',
    (method, type, isArray): void => {
      const table = new BaseTableCore();
      table[method]('value');
      table[method]('optionalValue', { isNullable: true });

      expect(table.getNewColumns()).toMatchObject([
        { name: 'value', type, isArray, isNullable: false },
        { name: 'optionalValue', type, isArray, isNullable: true }
      ]);
    }
  );

  it('uses default and customized lengths, precision, and scale', (): void => {
    const table = new BaseTableCore();
    table.string('title');
    table.string('alias', 20, { isUnique: true });
    table.decimal('weight');
    table.decimal('adjustment', 8, 3, { isNullable: true });

    expect(table.getNewColumns()).toMatchObject([
      { name: 'title', type: 'character varying', length: 255 },
      { name: 'alias', type: 'character varying', length: 20, isUnique: true },
      { name: 'weight', type: 'decimal', precision: 10, scale: 2 },
      {
        name: 'adjustment',
        type: 'decimal',
        precision: 8,
        scale: 3,
        isNullable: true
      }
    ]);
  });

  it('assigns different database defaults to UUID v4 and UUID v7 primary keys', (): void => {
    expect(new BaseTableCore().uuid().tableColumn).toMatchObject({
      name: 'id',
      type: 'uuid',
      isPrimary: false
    });
    expect(
      new BaseTableCore().uuid('externalId', { isUnique: true }).tableColumn
    ).toMatchObject({
      name: 'externalId',
      isUnique: true
    });
    expect(new BaseTableCore().primaryUuid().tableColumn).toMatchObject({
      name: 'id',
      type: 'uuid',
      isPrimary: true,
      default: 'uuid_generate_v4()'
    });
    expect(
      new BaseTableCore().primaryUuid('legacyId', { comment: 'Legacy ID' })
        .tableColumn
    ).toMatchObject({
      name: 'legacyId',
      comment: 'Legacy ID'
    });
    expect(new BaseTableCore().primaryUuidV7().tableColumn).toMatchObject({
      name: 'id',
      type: 'uuid',
      isPrimary: true,
      default: 'uuidv7()'
    });
    expect(
      new BaseTableCore().primaryUuidV7('workoutId', { comment: 'Workout ID' })
        .tableColumn
    ).toMatchObject({
      name: 'workoutId',
      comment: 'Workout ID'
    });
  });

  it('defines creation and update defaults and a nullable soft-delete timestamp', (): void => {
    const table = new BaseTableCore();
    table.baseTime();
    table.deletedAt();

    expect(table.getNewColumns()).toMatchObject([
      {
        name: 'createdAt',
        type: 'timestamptz',
        default: 'now()',
        isNullable: false
      },
      {
        name: 'updatedAt',
        type: 'timestamptz',
        default: 'now()',
        isNullable: false
      },
      { name: 'deletedAt', type: 'timestamptz', isNullable: true }
    ]);
  });

  it('collects declared drops, indexes on existing and new columns, and foreign keys', (): void => {
    const table = new BaseTableCore();
    table.dropColumn('obsolete');
    table.uuid('workoutId').index().foreign('Workout');
    table.string('title');
    table.addIndexAlreadyColumn('ownerId');

    expect(table.columnToDeletes).toEqual(['obsolete']);
    expect(table.getIndexColumns()).toMatchObject([
      { name: 'workoutId' },
      { name: 'ownerId' }
    ]);
    expect(table.getForeignKeys()).toMatchObject([
      { columnNames: ['workoutId'], referencedTableName: 'Workout' }
    ]);
  });
});
