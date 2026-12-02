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

TypeORM schema synchronization is disabled. Use relative imports in migrations so the TypeORM CLI can load them directly. After adding an entity or changing its mapping, generate a migration against the development database. Review it before running it.

```sh
yarn migration:create src/database/migrations/Example
yarn migration:generate src/database/migrations/Example
yarn migration:run
yarn migration:revert
```

Use `migration:create` for a handwritten migration and `migration:generate` to compare the entity metadata with the live schema. The starter ships without a database schema, so generation requires adding an entity or changing an existing mapping.

## Checks

Run `yarn check` for ESLint, Prettier, and cspell, `yarn test` for Jest and Supertest, and `yarn build` to compile. Run `yarn start` to start the compiled app. The test suite runs without Docker.

Husky runs `yarn check` before a commit and validates the message with commitlint. For example, use `feat: add workout logging`.

## Workout logging

Supply the client ID in the URL. These endpoints do not require authentication.
The request body for logging can be a single entry or a bulk object. A bulk
request accepts up to 100 entries, each with 1 to 100 ordered sets. Weight must be
between 0 and 1e298, inclusive, so converted weights and PR metrics fit in JSON
numbers even at the maximum rep count. Identifiers, retry keys, exercise names,
and muscle-group labels are limited to 512 UTF-8 bytes after trimming.

```sh
curl -X POST http://localhost:3001/api/v1/users/client-123/workout-entries \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: client-123-session-01' \
  -d '{"date":"2026-12-02T09:30:00+07:00","exerciseName":"Bench Press","muscleGroup":"Chest","sets":[{"reps":8,"weight":135,"unit":"lb"}]}'
```

For bulk logging, wrap entry objects in `{"entries":[...]}`. All entries and
sets commit together. Reuse an optional `Idempotency-Key` with the same
client and normalized payload to recover the original `201` response after a
retry. Reuse with a different payload returns `409`. Independent submissions
can share a user, date, and exercise.

```sh
curl 'http://localhost:3001/api/v1/users/client-123/workout-entries?exerciseName=bench&muscleGroup=Chest&unit=kg&limit=50'
curl 'http://localhost:3001/api/v1/users/client-123/personal-records?exerciseName=Bench%20Press&from=2026-12-01T00:00:00Z&to=2027-01-01T00:00:00Z&compareFrom=2026-11-01T00:00:00Z&compareTo=2026-12-01T00:00:00Z'
```

History uses a case-insensitive literal substring for the exercise filter and
a case-insensitive exact match for the muscle group. Pass `nextCursor` as
`cursor` with the same filters to continue. History defaults to each set's
original unit and always includes normalized `weightKg`. PRs match an exact
exercise name case-insensitively and default to kilograms. PR values rank single
sets by weight, reps × weight, and Epley estimated 1RM
(weight × (1 + reps/30)). Converted values and returned PR values use up to six
decimal places. Each PR includes the date and entry ID of the winning set.

All input timestamps require an explicit UTC offset, including `Z`, with up to
millisecond precision. History and PR date bounds include the start and exclude
the end. PostgreSQL stores instants in UTC and responses use UTC, so the original
offset is discarded. For user-local days or months, calculate the offset for
each boundary separately, especially across daylight-saving transitions. Empty
windows return HTTP `200` with an empty history or null PRs and a message key.

Run `yarn migration:run` before starting the updated app. The migration role
must be able to install the PostgreSQL `pg_trgm` extension in `public`, or
the extension can be provisioned there before running migrations.

### PostgreSQL verification

The optional integration suite creates and drops a temporary schema in the
configured development database. It exercises migration apply and revert,
atomicity, concurrent retries, and all three routes.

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
| Late history page using the date and ID index    |        0.12 ms |
| Fetch sets for the 50 returned entries           |        3.69 ms |
| Literal substring search using the trigram index |        1.24 ms |
| Two-period PRs for 250 matching entries          |        4.17 ms |
| Two-period PRs for 45,000 matching entries       |      564.57 ms |
