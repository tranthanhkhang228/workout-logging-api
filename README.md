# Workout Logging API

NestJS and TypeORM starter with PostgreSQL 18 and application-generated UUIDv7 identifiers.

## Local setup

Use Node.js 26.14.0. With NVM, install and select the version in `.nvmrc`. Install Corepack for that Node installation and enable its Yarn shim. The `packageManager` field selects the pinned Yarn release.

```sh
npm install --global corepack
corepack enable
yarn --version
yarn install --immutable
cp .env.example .env
docker compose up -d --wait
yarn start:dev
```

On PowerShell, copy the example with `Copy-Item .env.example .env`. PostgreSQL runs in Docker and NestJS runs on the host. PostgreSQL stores its data in the named Compose volume and uses UTC.

| Variable      | Local example            |
| ------------- | ------------------------ |
| `DB_NAME`     | `workout_logging`        |
| `DB_USER`     | `workout`                |
| `DB_PASSWORD` | `local_workout_password` |
| `DB_HOST`     | `127.0.0.1`              |
| `DB_PORT`     | `15432`                  |
| `APP_PORT`    | `3001`                   |

`NODE_ENV` defaults to development, `TZ` defaults to UTC, and `APP_API_PREFIX` defaults to `api/v1`. The example file also includes `APP_CORS_ORIGINS` and `DB_SSL`.

Existing process environment variables take precedence over values from `.env`. The PostgreSQL image uses the database name, user, and password to initialize an empty data volume.

- Health endpoint at [localhost:3001/api/v1/health](http://localhost:3001/api/v1/health)
- Scalar API reference at [localhost:3001/api/v1/docs](http://localhost:3001/api/v1/docs)
- OpenAPI JSON at [localhost:3001/api/v1/docs/openapi.json](http://localhost:3001/api/v1/docs/openapi.json)

Scalar loads its pinned browser bundle from jsDelivr. The OpenAPI JSON is served by the application.

## Migrations

See [database conventions](docs/database-conventions.md) for entity, column, and migration rules.

TypeORM schema synchronization is disabled. The TypeORM CLI resolves `~/` imports through the TypeScript configuration. Review migrations against the development database before running them.

```sh
yarn migration:create src/database/migrations/Example
yarn migration:generate src/database/migrations/Example
yarn migration:run
yarn migration:revert
```

Use `migration:create` for a handwritten migration and `migration:generate` to compare the entity metadata with the live schema.

## Checks

Run `yarn check` for ESLint, Prettier, and cspell, `yarn test` for Jest and Supertest, and `yarn build` to compile. Run `yarn start` to start the compiled app. The test suite runs without Docker.

Husky runs `yarn check` before a commit and validates the message with commitlint. For example, use `feat: add workout logging`.

## Workout logging

Supply the client UUID in the URL. These endpoints do not require authentication.
Send a JSON object with a `date` in `MM/DD/YYYY` format and an `entries` array
of 1 to 100 entries. Include a `Timezone` header with an IANA name. Each entry
has 1 to 100 ordered sets. Each set accepts 1 to 100 reps and a weight from 0 to
1,000 in the supplied unit. Exercise names and muscle-group labels are limited
to 200 characters after trimming.

```sh
curl -X POST http://localhost:3001/api/v1/users/01943ea5-07a0-7000-8000-000000000001/workout-entries \
  -H 'Content-Type: application/json' \
  -H 'Timezone: Asia/Bangkok' \
  -d '{"date":"12/02/2026","entries":[{"exerciseName":"Bench Press","muscleGroup":"Chest","sets":[{"reps":8,"weight":135,"unit":"lb"}]}]}'
```

All entries and sets in the batch commit together. The date applies to every
entry and is stored as the start of the day in the supplied timezone, as
resolved by Day.js. Calendar days skipped entirely in that timezone return
`400`. Set units are `kg`, `lb`, and `st` (stone). For example, `2 st` is
stored as `weight: 2`, `unit: "st"`, and `weightKg: 12.70058636`.

If another transaction is writing for the same user and converted instant,
the API returns `409` with `someone_is_logging_on_this_date_please_try_later`. A subsequent submission can
append entries after the transaction ends. Each successful submission creates
its own entries.

```sh
curl 'http://localhost:3001/api/v1/users/01943ea5-07a0-7000-8000-000000000001/workout-entries?exerciseName=bench&muscleGroup=Chest&limit=50'
curl 'http://localhost:3001/api/v1/users/01943ea5-07a0-7000-8000-000000000001/personal-records?exerciseName=Bench%20Press&from=1796083200&to=1798761600&compareFrom=1793491200&compareTo=1796083200'
```

History uses a case-insensitive literal substring for the exercise filter and
a case-insensitive exact match for the muscle group. History returns `items`
ordered by workout date, newest first, with the entry UUID breaking date ties.
Pass `nextCursor` as `after` to continue toward older entries or as `before`
to continue a newer-page request. To switch directions, use the last item's ID
for `after` or the first item's ID for `before`. Keep the same filters.
The default page size is 10 and the maximum is 1,000. A valid UUID outside the
filtered history returns an empty page. History returns each set's original
weight and unit alongside the stored `weightKg`. PRs match an exact
exercise name case-insensitively. PRs accept `unit=kg`, `unit=lb`, or `unit=st`
and default to kilograms. PR values rank single
sets by weight, reps × weight, and Epley estimated 1RM
(weight × (1 + reps/30)). Returned PR values use up to six
decimal places. Each PR includes the date and entry ID of the winning set.

Responses and date filters use whole Unix seconds. History and PRs accept
integer query values for `from`, `to`, `compareFrom`, and `compareTo`. A
converted workout date or date filter must fall within `0` to `4133980799` (UTC
years 1970 through 2100). PostgreSQL stores workout instants as `timestamptz`.
Responses round legacy timestamps with fractional seconds down. Date ranges
include the start and exclude the end. For user-local days or months, convert
each local boundary to Unix seconds using the offset at that boundary. Empty
windows return HTTP `200` with an empty history or null PRs and a message key.

For a fresh database, run `yarn migration:run` before starting the app. For an
existing deployment, retire all application instances that still use
`WorkoutRequest` before running the migration that drops it. That migration
deletes old retry records. Rolling it back recreates an empty table. The migration role
must be able to install the PostgreSQL `pg_trgm` extension in `public`, or
the extension can be provisioned there before running migrations. Apply the
migration that drops the `WorkoutSet.unit` check before deploying an API
version that accepts `st`. The API validates units. Reverting the migration
restores the database check and requires all stored units to be `kg` or `lb`.

### PostgreSQL verification

The optional integration suite creates and drops a temporary schema in the
configured development database. It exercises migration apply and revert,
atomicity, advisory locks, and all three routes.

```powershell
$env:WORKOUT_POSTGRES_TEST = '1'
$env:WORKOUT_POSTGRES_BENCHMARK = '1'
yarn test src/workout-entries/tests/workout.postgres.spec.ts
```

The benchmark flag adds 50,000 workouts and 150,000 sets for one client and
prints `EXPLAIN (ANALYZE, BUFFERS)` for the SQL issued by the endpoints.

Sample PostgreSQL 18.7 run on an Intel Core i5-8300H host with 16 GiB RAM.
The figures below are database execution times from the fixture.

| Statement                                        | Execution time |
| ------------------------------------------------ | -------------: |
| Late history page using the date and ID index    |        0.08 ms |
| Fetch sets for the 10 returned entries           |        0.88 ms |
| Literal substring search using the trigram index |        0.67 ms |
| Two-period PRs for 250 matching entries          |        3.54 ms |
| Two-period PRs for 45,000 matching entries       |      411.00 ms |
