# Workout Logging API (NestJS)

## Overview

Coaches can log a client's workouts in batches, browse workout history, and
compare personal records (PRs) across date ranges. The API preserves each set's
original weight and unit and stores a normalized kilogram value for ranking.

## Tech Stack

- Node.js 26.14.0, Yarn 4.10.3, TypeScript, and NestJS 11 with Express
- TypeORM 0.3 and PostgreSQL 18, with PostgreSQL running in Docker Compose locally
- Class Validator and Class Transformer for DTO validation, Day.js for timezones,
  and Math.js and Decimal.js for weight conversion
- OpenAPI via NestJS Swagger, Scalar for the interactive reference, Jest and
  Supertest for tests

## Project Structure

    .
    |-- src/
    |   |-- config/                       -> environment, database, security, and validation setup
    |   |   `-- tests/                    -> configuration unit tests
    |   |-- core/                         -> shared application components
    |   |   |-- bootstraps/               -> NestJS application setup
    |   |   |-- constants/
    |   |   |-- decorators/               -> request parameters and validation
    |   |   |-- entities/                 -> shared TypeORM base entity
    |   |   |-- helpers/
    |   |   |-- middleware/               -> request IDs and structured request logging
    |   |   |-- pipes/                    -> input trimming
    |   |   |-- responses/                -> shared API response models
    |   |   |-- tests/                    -> core unit tests and HTTP integration tests
    |   |   `-- transformers/             -> database timestamp conversion
    |   |-- libs/                         -> reusable internal packages
    |   |   |-- env-parser/
    |   |   |-- swagger-helper/
    |   |   |-- typeorm-helper/
    |   |   `-- typeorm-migration/
    |   |-- workout-entries/              -> workout logging, history, and personal records
    |   |   |-- constants/
    |   |   |-- databases/
    |   |   |   `-- migrations/           -> workout schema migrations
    |   |   |-- entities/                 -> TypeORM entities
    |   |   |-- enums/                    -> weight units
    |   |   |-- http/
    |   |   |   |-- controllers/          -> REST endpoints
    |   |   |   |-- dto/                  -> request bodies and query validation
    |   |   |   `-- responses/            -> API response models
    |   |   |-- repositories/             -> workout persistence and queries
    |   |   |-- services/                 -> business logic and unit tests
    |   |   |-- tests/                    -> PostgreSQL integration tests and benchmark
    |   |   |-- types/
    |   |   `-- workout.module.ts
    |   |-- app.module.ts                 -> application module registration
    |   |-- health.controller.ts          -> liveness endpoint
    |   `-- main.ts                       -> application entry point
    |-- documentation/                    -> schema, pagination, timezones, units, and QA cases
    |-- docs/                             -> database conventions
    |-- lint/                             -> custom ESLint rules
    |-- .husky/                           -> Git hooks
    |-- .yarnrc.yml                       -> Yarn configuration
    |-- AI_WORKFLOW.md                    -> AI-assisted development notes
    |-- compose.yaml                      -> local PostgreSQL service
    `-- jest.config.cjs                   -> test discovery and coverage thresholds

## Quick Start

### Prerequisites

- Node.js 26.14.0, as pinned in [`.nvmrc`](.nvmrc)
- Corepack with Yarn 4.10.3, as pinned in [`package.json`](package.json)
- A running Docker Engine or Docker Desktop with Docker Compose v2 and
  support for `docker compose up --wait`

### Setup

Run from the repository root. Compose runs PostgreSQL, and Yarn runs the
NestJS API on the host.

```sh
npm install --global corepack
corepack enable
yarn --version
yarn install --immutable
cp .env.example .env
docker compose up -d --wait
yarn migration:run
yarn start:dev
```

Use `Copy-Item .env.example .env` in PowerShell. Keep your existing `.env` if
you already configured one. If the active Yarn shim resolves to a different
release, run the Yarn commands as `corepack yarn ...`.

TypeORM does not synchronize the schema or run migrations at startup. Run
`yarn migration:run` after PostgreSQL is healthy on a fresh database and after
pulling new migrations. The health endpoint should then return
`{"status":"ok"}`.

### Environment variables

[The example file](.env.example) supplies the local settings below. Existing
process environment variables take precedence over values in `.env`.

| Variable           | Local example            | Purpose                                                                                  |
| ------------------ | ------------------------ | ---------------------------------------------------------------------------------------- |
| `NODE_ENV`         | `development`            | Runtime mode. Also accepts `test` and `production`.                                      |
| `TZ`               | `UTC`                    | Node process timezone. Workout logging uses the request's `Timezone` header.             |
| `APP_API_PREFIX`   | `api/v1`                 | Route prefix without leading or trailing slashes.                                        |
| `APP_PORT`         | `3001`                   | HTTP port. The code default is `3000` if omitted.                                        |
| `APP_CORS_ORIGINS` | `*`                      | Allowed browser origins. Supports comma-separated exact origins and wildcard subdomains. |
| `DB_HOST`          | `127.0.0.1`              | PostgreSQL host reachable by the API.                                                    |
| `DB_PORT`          | `15432`                  | PostgreSQL host port. The code default is `5432` if omitted.                             |
| `DB_NAME`          | `workout_logging`        | Required database name.                                                                  |
| `DB_USER`          | `workout`                | Required database role.                                                                  |
| `DB_PASSWORD`      | `local_workout_password` | Required database password.                                                              |
| `DB_SSL`           | `false`                  | Set to `true` to use TLS with certificate verification.                                  |

Compose uses the database name and credentials when initializing its named
volume. Changing those variables later does not update roles or credentials
in an existing volume.

## API Documentation

| Resource                               | Local endpoint                                                                            |
| -------------------------------------- | ----------------------------------------------------------------------------------------- |
| Health check                           | [GET /api/v1/health](http://localhost:3001/api/v1/health)                                 |
| Public Scalar UI                       | [GET /api/v1/docs](http://localhost:3001/api/v1/docs)                                     |
| Public OpenAPI JSON                    | [GET /api/v1/docs/openapi.json](http://localhost:3001/api/v1/docs/openapi.json)           |
| Development and test full Scalar UI    | [GET /api/v1/documents](http://localhost:3001/api/v1/documents)                           |
| Development and test full OpenAPI JSON | [GET /api/v1/documents/openapi.json](http://localhost:3001/api/v1/documents/openapi.json) |

The health endpoint reports HTTP liveness. The Scalar UI loads its pinned
browser bundle from jsDelivr. The API serves the OpenAPI JSON directly. The
legacy JSON routes are `/api/v1/docs-json` and, outside production,
`/api/v1/documents-json`.
Workout routes take a client UUID in `:id` and currently require no
authentication.

Every completed HTTP request returns an `X-Request-Id` response header.
The NestJS JSON log includes the same ID, method, matched route template,
status code, and elapsed time in milliseconds. An unmatched route is logged
as `null`. Request logs omit raw URLs and workout payloads.

### Log workouts

`POST /api/v1/users/:id/workout-entries` requires a `Timezone` header with an
IANA zone. The body takes one `MM/DD/YYYY` date and 1–20 entries. Each entry
has an exercise name, 1–20 ordered sets, and an optional muscle group. Reps
must be integers from 1 to 100 and weights must be numbers from 0 to 1,000.
Labels have a 200-character limit after trimming. Units are `kg`, `lb`, and
`st`.

```sh
curl -X POST 'http://localhost:3001/api/v1/users/01943ea5-07a0-7000-8000-000000000001/workout-entries' \
  -H 'Content-Type: application/json' \
  -H 'Timezone: Asia/Bangkok' \
  -d '{"date":"12/02/2026","entries":[{"exerciseName":"Bench Press","muscleGroup":"Chest","sets":[{"reps":8,"weight":2,"unit":"st"}]}]}'
```

HTTP `201` returns the committed entries in submission order.

```json
{
  "entries": [
    {
      "id": "01943ea5-07a0-7000-8000-000000000010",
      "userId": "01943ea5-07a0-7000-8000-000000000001",
      "date": 1796144400,
      "exerciseName": "Bench Press",
      "muscleGroup": "Chest",
      "sets": [
        { "reps": 8, "weight": 2, "unit": "st", "weightKg": 12.70058636 }
      ]
    }
  ]
}
```

### Read workout history

`GET /api/v1/users/:id/workout-entries` takes optional `exerciseName` (literal
case-insensitive substring), `muscleGroup` (case-insensitive exact match),
`from`, `to`, `limit`, `after`, and `before`.

```sh
curl 'http://localhost:3001/api/v1/users/01943ea5-07a0-7000-8000-000000000001/workout-entries?exerciseName=bench&muscleGroup=Chest&limit=10'
```

HTTP `200` returns `{ "items": [...], "nextCursor": null, "message": null }`
for a final page with results. The items use the same shape as the entries
in the POST response. Empty results return
`{ "items": [], "nextCursor": null, "message": "no_workout_entries_found" }`.
See [cursor pagination](documentation/cursor-pagination.md).

### Read personal records

`GET /api/v1/users/:id/personal-records` requires `exerciseName` as a
case-insensitive exact match. The optional `from` and `to` bound the primary
period. Supply both `compareFrom` and `compareTo` to request a comparison
period. Date bounds use whole Unix seconds and are inclusive at the start and
exclusive at the end. The optional `unit` defaults to `kg`.

```sh
curl 'http://localhost:3001/api/v1/users/01943ea5-07a0-7000-8000-000000000001/personal-records?exerciseName=Bench%20Press&unit=st'
```

HTTP `200` returns the following shape for the example workout.

```json
{
  "unit": "st",
  "primary": {
    "from": null,
    "to": null,
    "heaviestSet": {
      "value": 2,
      "weight": 2,
      "reps": 8,
      "date": 1796144400,
      "entryId": "01943ea5-07a0-7000-8000-000000000010"
    },
    "highestVolumeSet": {
      "value": 16,
      "weight": 2,
      "reps": 8,
      "date": 1796144400,
      "entryId": "01943ea5-07a0-7000-8000-000000000010"
    },
    "bestEstimatedOneRepMax": {
      "value": 2.533333,
      "weight": 2,
      "reps": 8,
      "date": 1796144400,
      "entryId": "01943ea5-07a0-7000-8000-000000000010"
    },
    "message": null
  },
  "comparison": null
}
```

A requested comparison has the same shape as `primary`. A period with no
matches has three null records and `message: "no_personal_records_found"`.
The API ranks individual sets by weight, volume (`reps × weight`), and
Epley estimated 1RM (`weight × (1 + reps / 30)`). Ties go to the earliest
workout, then entry ID and set position.

### Error responses

Explicit application errors use a snake_case string in `message`. For
example, an invalid path UUID returns `id_param_must_be_uuid` and a missing
or invalid `Timezone` header returns `invalid_timezone_header`, both with
HTTP `400`. If another transaction holds the lock for the same user and
resolved workout instant, POST returns HTTP `409`.

```json
{
  "statusCode": 409,
  "error": "Conflict",
  "message": "someone_is_logging_on_this_date_please_try_later"
}
```

One DTO validation failure uses a one-element `message` array, such as
`["entries_must_contain_at_least_1_elements"]`. Multiple DTO failures return
HTTP `400` with `messages` and separate zero-based property paths.

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "messages": [
    {
      "key": "reps_must_not_be_less_than_1",
      "property": "entries.0.sets.0.reps"
    },
    {
      "key": "weight_must_not_be_less_than_0",
      "property": "entries.0.sets.0.weight"
    }
  ]
}
```

## Database Documentation

See the [database schema and caching strategy](documentation/schema.md),
[cursor pagination](documentation/cursor-pagination.md),
[timezone handling](documentation/timezone.md), and
[weight units](documentation/weight-unit.md).

## Migrations

The TypeORM CLI resolves the `~/` import alias through TypeScript. Follow
the [entity and migration conventions](docs/database-conventions.md) and
review generated SQL before applying it.

```sh
yarn migration:create src/database/migrations/Example
yarn migration:generate src/database/migrations/Example
yarn migration:run
yarn migration:revert
```

`migration:create` scaffolds a handwritten migration.
`migration:generate` compares entity metadata with the configured database.
The app uses manually maintained indexes and constraints, so review the diff
before adopting generated SQL. `migration:revert` targets the last applied
migration.

- The migration role needs permission to install `pg_trgm` in `public`, or
  an administrator can provision the extension there first.
- Retire app instances that use `WorkoutRequest` before running the migration
  that drops it. Reverting recreates an empty table.
- Apply the migration that drops the `WorkoutSet.unit` check before deploying
  an API that writes `st`. Reverting restores the earlier check and requires
  every stored unit to be `kg` or `lb`.

## Checks

| Command                 | Purpose                                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------- |
| `yarn check`            | ESLint, Prettier, and cspell                                                                                |
| `yarn test`             | Jest and Supertest. The default suite runs without PostgreSQL.                                              |
| `yarn test:unit`        | Unit specs for individual implementations.                                                                  |
| `yarn test:integration` | HTTP and PostgreSQL integration specs. Requires PostgreSQL.                                                 |
| `yarn test:coverage`    | All suites with a 90% global threshold for statements, branches, functions, and lines. Requires PostgreSQL. |
| `yarn build`            | Compile the application. Use `yarn start` to run the compiled app.                                          |

Husky runs `yarn check` before commits and commitlint checks the commit message.
See the [test case catalog](documentation/test-case.md) for suite coverage.

## PostgreSQL Verification

Start PostgreSQL with `docker compose up -d --wait`. The integration suite
creates and drops its own PostgreSQL schema in the configured database. It
applies and reverts the migrations in that schema and tests the three workout
routes against PostgreSQL.

```sh
yarn test:integration
yarn test:coverage
WORKOUT_POSTGRES_BENCHMARK=1 yarn test:coverage
```

In PowerShell, set `$env:WORKOUT_POSTGRES_BENCHMARK = '1'` before running
`yarn test:coverage` to include the benchmark. Open `coverage/index.html`
for the coverage report.

The optional benchmark loads 50,000 workouts and 150,000 sets for one user
and prints `EXPLAIN (ANALYZE, BUFFERS)`. These are sample database execution
times from PostgreSQL 18.7 on an Intel Core i5-8300H host with 16 GiB RAM.

| Statement                                        | Execution time |
| ------------------------------------------------ | -------------: |
| Late history page using the date and ID index    |        0.08 ms |
| Load entries and sets for a 10-entry page        |        0.88 ms |
| Literal substring search using the trigram index |        0.67 ms |
| Two-period PRs for 250 matching entries          |        3.54 ms |
| Two-period PRs for 45,000 matching entries       |      411.00 ms |

## Trade-offs

**History weight display.** The assignment asks the history endpoint to
return weights in the caller's requested unit. This implementation puts
that display decision in the frontend. The backend returns each set's
original `weight` and `unit` alongside its normalized `weightKg`. The
frontend can show the original values or convert `weightKg` to the user's
preferred unit and apply display rounding. This keeps one history response
usable across display preferences. Server-side history conversion remains
a gap against the assignment's API contract.

**Exercise-to-muscle-group mapping.** The assignment calls for a configurable
mapping. The current API accepts an optional `muscleGroup` on each workout
entry and filters history by that stored label. A separate exercise metadata
API could let coaches or administrators create, read, update, and delete
exercise-to-muscle-group mappings. Logging could then use the configured group
when a caller omits the label. Managing those mappings is a separate feature
from workout logging and is deferred in this implementation.

**Current PR query.** PostgreSQL filters by user, exercise, and date and ranks
the matching sets on every request. A materialized common table expression
reuses candidates within each period. The results reflect one database
snapshot and see workouts committed before the query starts. The 45,000-entry
benchmark shows the cost of broad queries. It does not measure concurrency,
cache misses across users, or latency at 20 billion entries.

**Proposed PR summaries.** If a few minutes of staleness are acceptable,
maintain daily winners per user and exercise in a PostgreSQL summary table.
A background worker updates affected days from durable jobs recorded with
workout writes. For an arbitrary range, combine winners from complete days
with raw sets from partial boundary days. Track the oldest pending job to
measure freshness. A native materialized view offers simpler reads, but a
full refresh reruns its defining query. See the
[proposed summary and caching strategy](documentation/schema.md#proposed-pr-summaries).
