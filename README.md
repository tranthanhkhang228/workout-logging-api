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
