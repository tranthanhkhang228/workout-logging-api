# Database conventions

## Entities and columns

- Name entity classes and database tables in singular CapitalCase (PascalCase). For example, map `WorkoutEntryEntity` to the `WorkoutEntry` table. Quote table names in raw PostgreSQL queries to preserve their case.
- Use camelCase for database column names and mapped entity properties. Use `userId`, `createdAt`, and `weightKg`, for example.
- All entities extend `BaseEntity` (`src/core/entities/base.entity.ts`). It defines `id` with `@PrimaryGeneratedColumn('uuid')` and exposes the `timestamptz` columns `createdAt` and `updatedAt` as numeric epoch timestamps via `TimestampTransformer`.
- Use `DecimalTransformer` or `DecimalStringTransformer` with `decimal.js` for decimal columns. Keep money and quantities out of JavaScript floating-point arithmetic.

## Migrations

- Write one migration file per entity for schema creation. Prefix the filename with the current timestamp to define execution order.
- Extend `BaseMigration` and use `this.create(tableName, (table) => { ... })` to define new tables. Use `table` methods such as `table.timestamptz(...)` and `table.enum(...)` to define columns. Use the available `BaseMigration` helpers for other operations, such as `this.update(...)`, `this.drop(...)`, and `this.createUnique(...)`. Use `this.execute(...)` for raw SQL when neither the helpers nor the query runner can express the operation.
- Prefer `this.queryRunner.createForeignKeys(...)` with `TableForeignKey`, `this.queryRunner.createUniqueConstraint(...)` with `TableUnique`, and `this.queryRunner.createIndex(...)` with `TableIndex`. Use the query-runner constraint APIs for checks as well. Use raw SQL for PostgreSQL features these APIs cannot express, such as expression indexes and extension installation.
- Define indexes and unique constraints in the migration. Keep `@Index` and `@Unique` off entity classes.
- Use `yarn migration:create` to scaffold a handwritten migration. Use `yarn migration:generate` to compare entity metadata with the development database. Review the generated SQL before running a migration.
- Edit staged or unstaged migrations when needed. Create a new migration for changes to a migration that has already been committed.

### Method order

1. `run` creates or changes the schema, then calls `addConstraints` when needed.
2. `rollback` reverses the changes made by `run`.
3. `addConstraints` calls the helpers the migration needs, such as `addIndexes`, `addForeignKeys`, and `addUniqueKeys`.
4. Put those helpers after `addConstraints`.

### Constraint and index names

| Object      | Pattern                                                                |
| ----------- | ---------------------------------------------------------------------- |
| Index       | `IDX_<table>_<column>[_<column>...]` or `IDX_<table>_<business-logic>` |
| Foreign key | `FK_<table>_<column>_<referenced_table>`                               |
| Unique key  | `UQ_<table>_<column>[_<column>...]`                                    |
