# AI workflow

## Tools I used

I used OpenAI Codex as my AI coding assistant for this project. I used its chat
to discuss trade-offs and its workspace tools to inspect and change the NestJS
repository and run checks.

| Area          | How I used Codex                                                                                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Architecture  | I asked it to compare cursor approaches, work through timezone and transaction behavior, and evaluate ways to precompute personal records. The daily PR summary table remains a proposal.                                |
| Coding        | I gave it implementation plans for the workout routes, migrations, DTO validation, and TypeORM persistence, then followed up with focused changes.                                                                       |
| Testing       | I asked it to run Jest and Supertest against PostgreSQL, test migration rollback and concurrent writes, and inspect query plans on a fixture with 50,000 entries and 150,000 sets.                                       |
| Debugging     | I used it to trace behavior through the actual code. For example, I asked why nested validation returned dotted field paths and why invalid IDs and timezone headers had a different response shape from service errors. |
| Documentation | I asked it to reconcile the README and reference pages with the DTOs, migrations, and tests, and to verify the quick start against a fresh Compose database.                                                             |

## Where I corrected AI output

1. **Concurrent writes and idempotency.** The first implementation used an
   `Idempotency-Key` and stored responses so clients could replay a request.
   Requests with different keys could still write concurrently for the same
   user and workout date. My requirement was to prevent that overlap and let
   the user append more exercises later. I asked Codex to remove the key and
   use a PostgreSQL transaction-scoped advisory lock keyed by the user ID and
   resolved workout instant. An overlapping write gets HTTP `409`. A later
   write can append after the transaction releases the lock. Commit `1ba4084`
   implemented the switch from retry keys to advisory locking.
2. **Class property declarations.** Codex proposed `declare` to remove the
   definite assignment `!` from DTO, response, and entity properties. I asked
   it to set `"strictPropertyInitialization": false` in
   [tsconfig.json](tsconfig.json) so those classes can use plain declarations
   such as `unit: WeightUnitEnum`. NestJS and TypeORM populate these properties
   at runtime. The project still has `"strict": true`, with the property
   initialization check disabled project-wide. Commit `32db348` added the
   setting.
3. **Workout dates.** Codex proposed preserving SQL flooring when moving
   history reads to TypeORM. I asked it to return the Unix seconds already
   supplied by `TimestampTransformer`. Commit `5480d04` made that change and
   kept cursor comparisons at the database timestamp's full precision.
4. **Stone units.** Codex initially exposed `stone` in the API. I chose `st`
   to match the abbreviated tokens `kg` and `lb`. Commit `2ef2e2a` added the
   public token and kept Math.js's `stone` name for internal conversion.

## Suggestion I rejected

- **Local repository binding.** Codex proposed
  `const entryRepo = manager.withRepository(this.entryRepo)`. I preferred a
  shared transaction-context library that supplies the active `EntityManager`
  so services can call `this.entryRepo` directly. The library remains a
  proposal. Commit `1ba4084` uses explicit transaction-manager saves.
- **Two queries to load a history page.** Codex proposed one `getMany()` for
  entries and another for sets. I chose a single joined entity read because
  TypeORM can load the `sets` relation for the selected entry IDs. The query
  still selects page IDs first so the limit applies to entries. Commit
  `5480d04` implemented the joined read.

## How I prompted

I started with the full assignment context and constraints, including the API
contract, expected data volume, timezone handling, and concurrent writes. I
broke implementation into smaller prompts for DTOs, migrations, logging,
history, PRs, and error responses. For larger changes, I worked from a written
plan. For follow-ups, I cited the actual method or response field and supplied
an example when the desired shape mattered.

I used repository rules in [AGENTS.md](AGENTS.md) and
[database conventions](docs/database-conventions.md) to carry preferences
across prompts. For example, migrations use singular PascalCase table names,
camelCase column names, and TypeORM query-runner APIs where they fit. I asked
for concrete verification such as `yarn check`, PostgreSQL tests, and
`EXPLAIN (ANALYZE, BUFFERS)`, and requested commits separately.
