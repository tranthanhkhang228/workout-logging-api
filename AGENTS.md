# AGENTS.md

Guidance for coding agents working in the Workout Logging API repository.

Workout Logging API backend: NestJS 11 + TypeORM 0.3 + PostgreSQL 18. The `README.md` covers env vars, the error-response shape, and DB naming conventions — read it for those topics; this file focuses on architecture and conventions that span multiple files.

**Before starting work on a prompt, say `Coding Workout Logging API`.** This repo uses Git linked working folders — confirm the active branch with `git status --short --branch` first. Keep changes scoped to the request; never modify `.env` or revert unrelated work.

## Commands

Use Node.js 26.14.0 and Yarn 4.10.3. The `~/*` alias maps to `src/*` in TypeScript and Jest.

```bash
yarn install --immutable
docker compose up -d --wait
yarn start:dev
yarn build && yarn start

yarn check
yarn lint
yarn format
yarn format:check
yarn spell

yarn test
yarn test src/core/tests/http.spec.ts
yarn test -t "name of test"

yarn migration:create src/database/migrations/Example
yarn migration:generate src/database/migrations/Example
yarn migration:run
yarn migration:revert
```

`yarn check` runs ESLint, Prettier, and cspell. `yarn format` applies Prettier to `src/`. `yarn format:check` checks formatting across the repository. Add valid project terms to the cspell dictionary as needed.

Jest discovers `*.spec.ts` under `src/`. Compose starts PostgreSQL 18 from the official `postgres:18-alpine` image.

## Repositories & transactions

Custom repositories are registered, not via `@InjectRepository`, but through `TypeOrmHelperModule.forFeature({ entities: [...], repositories: [...] })`. Each repo class is decorated with `@CustomRepository(SomeEntity)` and is injected by its class type. Import / `BaseRepository` / `CustomRepository` from `~/libs/typeorm-helper`.

**Module boundaries (strict):** No `forwardRef`, and no nested/sub-modules inside a main module. Never import another module's entity or repository into a `*.module.ts` — import the _module_ and call its exported _services_. When that would create a circular dependency, create a `*-context.service.ts` in your own module that uses `ModuleRef` (in getters) to reach the other module's services; any service/helper in your module injects the context service. `ModuleRef` is allowed **only** inside `*-context.service.ts`. Context services call normal services, never each other. See `user-context.service.ts` for the reference pattern. A context service belongs to its own module to call circular services from other modules, doesn't import them in other modules.

`@Transactional()` (`~/libs/transaction`) wraps a method in a transaction stored in `AsyncLocalStorage`; repositories automatically pick up the transaction's `EntityManager` via `getTransactionContext()`.

## Feature module layout & service split

Each feature is a self-contained module folder (`users`, `workout-entries`, …) following: `entities/`, `enums/`, `repositories/`, `services/`, `http/{controllers,dto,responses}`, `factories/`, `types/`, `databases/{migrations,factories}`, `tests/`. Wire everything in the module's `*.module.ts`.

Business logic is **split across focused services** rather than one fat service — see `src/users/services/`. The file suffix dictates responsibility, and these placements are mandatory:

- `*.service.ts` — orchestration (the only thing controllers call).
- `*.assertion.service.ts` — **all** validation/guards that throw domain exceptions.
- `*.service.helper.ts` — helper methods (calculate / resolve / fetch a value), called from `*.service.ts`.
- `*-context.service.ts` — cross-module calls that would otherwise be circular (see module boundaries below).

File-placement rules (each is enforced socially, not by tooling — follow them): constants **only** in `constants/`, enums (named `*Enum`) in `enums/`, interfaces in `interfaces/` (one per file), types in `types/` (one per file), responses one-per-file in `http/responses/`.

Code style: arrow functions for standalone functions, normal `function`/methods inside classes. Every method/function needs an explicit return type. Object-typed arguments must be a DTO or a `*.type.ts`/`*.dto.ts` type — never an inline object literal type in the signature. Prefer `*Entity` as a type where possible.

Shared cross-module building blocks live in `src/core/` (base entities, decorators, transformers, helpers, interceptors, response classes). Reusable infra "packages" live in `src/libs/` (`validation`, `exception`, `i18n`, `env-parser`) — each has an `index.ts` barrel; import from `~/libs/<name>`.

## Entities & migrations

- All entities extend `BaseEntity` (`src/core/entities/base.entity.ts`): `id` is `@PrimaryGeneratedColumn('uuid')`, `createdAt`/`updatedAt` are `timestamptz` columns exposed to the app as **numeric epoch timestamps** via `TimestampTransformer`. Decimal columns use `DecimalTransformer` / `DecimalStringTransformer` with `decimal.js` — never use JS floats for money/quantities.
- Migrations use the fluent builder in `src/libs/typeorm-migration` (extend `BaseMigration`, use `BaseTable`/`BaseColumn` — e.g. `table.enum(...)`, `table.timestamptz(...)`). Use `yarn migration:create` for a handwritten migration or `yarn migration:generate` to compare entity metadata with the live database. Timestamp-prefixed filenames define ordering (use _now_ as the timestamp). Some migrations install Postgres functions called from repos via raw `SELECT`.
- **One migration file per entity.** Structure each as `run`, `rollback`, then `addConstraints` (which calls `addIndexes` / `addUniqueConstraints` / `addForeignKeys`), plus other methods as needed. Do **not** declare `@Index`/`@Unique` in entities — define them in the migration. Naming: index `IDX_<table>_<column>[_<column>...]` (or `IDX_<table>_<business-logic>`), foreign key `FK_<Table>_<column>_<referenced_Table>`, unique `UQ_<table>_<column>[_<column>...]`.
- During a working session you may edit migration files that are staged/unstaged; **never modify already-committed migration files.**

## Conventions & gotchas

- **i18n message keys, not English**: services throw exceptions with `snake_case` message keys (e.g. `throw new NotFoundException('user_not_found')`); the global exception filter translates them. Keys live in `src/i18n/en/{common,mail}.json`. Never return user-facing English from services. **Do not need to check translation** for now, just throw raw `snake_case` message keys.
- **ESLint is type-checked** (`recommendedTypeChecked`) and `consistent-type-imports` enforces `prefer: 'no-type-imports'` (use regular `import`, not `import type`). `max-lines` 400 / `max-lines-per-function` 50 (relaxed only for spec files).
- Global pipes/filters/guards are registered in `bootstrap.ts` and `app.module.ts`: trim pipe → validation pipe (`transform`, `whitelist`, `forbidUnknownValues`, `stopAtFirstError`) → exception filter; `ThrottlerGuard`, `SensitiveFieldsInterceptor` are global. The `SensitiveFieldsInterceptor` strips fields listed in `src/core/constants/sensitive-field.constant.ts` from responses.
- Request DTOs use `class-validator` with custom decorators from `src/core/decorators/` (e.g. `@IsCountryAlpha3`, `@IsTimezone`, `@IsAfterTimestamp`, `@IsDecimalCustom`). Responses are explicit `*.response.ts` classes.
- **Pin exact versions** when installing a new npm dependency (no `^`/`~`).
- When formatting text into another case, use the shared dependency `change-case` (or `case` if the project switches to it) instead of hand-rolled string manipulation.
- dayjs `utc`/`timezone`/`isoWeek` plugins are extended once in `bootstrap.ts` — do not re-extend them per file.
- APIs must be RESTful. Reuse the existing validation, transaction, typeorm-helper, i18n, mailer, testing, and swagger-helper utilities before writing new ones.
- **Max 4 parameters** per method/function. If it needs more, group them into `*.type.ts`/DTO object parameters — and split those objects by their related business concern (e.g. a "target" object and a "measurement" object), rather than merging everything into one catch-all object.
- Avoid comment everything. Add succinct comments only for non-obvious logic. Comment is for why, not for how.
- Husky runs `yarn check` before commits. Commitlint enforces Conventional Commits.
- Add or update API tests when behavior changes. For docs-only changes, run `yarn format:check` and `yarn spell`.
