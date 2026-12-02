# Workout Logging API release test cases

## Test setup

Run business cases against the release candidate in staging with PostgreSQL
and the release migrations applied. Use a disposable database for lock,
migration, rollback, and failure-injection checks. Record the build or commit,
API base URL, PostgreSQL version, and tester before starting.

- Prefix paths in this document with the deployed API base, such as
  `http://localhost:3001/api/v1`. Use JSON content and set `Timezone` on every
  POST unless the case says to omit it.
- Create two fresh synthetic UUIDs per case, **Client A** and **Client B**.
  You can generate one with `node -p "crypto.randomUUID()"`. Use the same
  IDs within a case and new IDs when rerunning it. A client row is unnecessary
  because the API accepts a UUID directly.
- Throughout the cases, **Log** means `POST /users/{id}/workout-entries`,
  **History** means `GET /users/{id}/workout-entries`, and **PRs** means
  `GET /users/{id}/personal-records`.
- Use the **standard set** `{"reps":8,"weight":40,"unit":"kg"}` wherever a
  fixture specifies only a label and date. Save the IDs from POST responses
  for history and PR assertions.
- **P0** covers the core logging and read paths, data integrity, and release
  health. **P1** covers boundary and regression scenarios. Automation links
  show relevant coverage. An individual case marked partially automated still
  needs its documented manual steps.

## Business acceptance cases

### LOG-01 — Log multiple exercises and read them back

**Priority** P0 · **Precondition** Client A has empty history.

**Data** `12/02/2026`, `Asia/Bangkok`, with these ordered entries and sets.

| Entry       | Group | Ordered sets (`reps × weight unit`) |
| ----------- | ----- | ----------------------------------- |
| Bench Press | Chest | `1 × 220 lb`, `25 × 42 kg`          |
| Deadlift    | Back  | `8 × 2 st`, `10 × 84 kg`            |

1. Log both entries for Client A in a single request.
2. Read History with `exerciseName=bench`, then with
   `exerciseName=deadlift`.
3. Compare each history item to the corresponding POST entry, including its ID
   and ordered sets.

**Expected** POST returns `201` with Bench Press first and Deadlift second.
Both entries have `date: 1796144400` and distinct generated UUIDs. The original
sets appear in the listed order with `weightKg` values `99.7903214`, `42`,
`12.70058636`, and `84`, respectively. Each filtered GET returns `200` with
one item matching the POST entry, `nextCursor: null`, and `message: null`.

**Automation** [PostgreSQL integration suite][postgres-tests], mixed units and submission order.

### LOG-02 — Enforce batch, set, rep, and weight boundaries

**Priority** P1 · **Precondition** Client A has empty history.

**Data** `12/02/2026`, `UTC`, distinct labels `QA Exercise 01` through
`QA Exercise 20`, and the standard set. In each entry, use
`1 × 0 kg` as the first set and `100 × 1000 kg` as the last set.

1. Log 20 entries with 20 sets each. Read History with `limit=50`.
2. Resubmit with a 21st entry. Repeat with 20 entries and a 21st set on
   the first entry.
3. Submit one-entry requests with `reps=0`, `reps=101`, `reps=1.5`,
   `weight=-1`, and `weight=1001`, changing one field per request.
4. Read History with `limit=50` again.

**Expected** Step 1 returns `201` and stores exactly 20 entries and 400 sets.
The first and last sets retain their original boundary values. Every request
in steps 2 and 3 returns `400`. Step 4 returns the same 20 entry IDs and
unchanged sets.

**Automation** Partial. [Batch DTO][batch-tests], [entry DTO][entry-tests],
and [set DTO][set-tests] cover the individual limits. Run the 400-set API
request in staging.

### LOG-03 — Reject a partially invalid batch

**Priority** P0 · **Precondition** Client A has empty history.

**Data** `12/02/2026`, `UTC`. Entry 1 is Bench Press with a standard
set. Entry 2 is Deadlift with one set, `8 × -1 kg`.

1. Log both entries in one request.
2. Read Client A's History for the submitted date.
3. Change the negative weight to `40` and submit both entries again.
4. Read the same history range.

**Expected** The first POST returns `400` with a one-item `message` array
containing `entries_1_sets_0_weight_must_not_be_less_than_0`. Step 2
returns `{"items":[],"nextCursor":null,"message":"no_workout_entries_found"}`
with HTTP `200`. The corrected POST returns `201`, and History now contains
exactly those two entries.

**Automation** Partial. [PostgreSQL integration][postgres-tests] covers
invalid later entries and a database failure after a successful first batch
of set inserts. The [HTTP suite][http-tests] covers validation error shapes.

### DATE-01 — Resolve a workout date in the submitted timezone

**Priority** P1 · **Precondition** Client A has empty history.

**Data** Use the standard set and a distinct exercise label for each row.

| Local date   | `Timezone`         | Expected UTC instant   | Expected `date` |
| ------------ | ------------------ | ---------------------- | --------------: |
| `12/02/2026` | `Asia/Bangkok`     | `2026-12-01T17:00:00Z` |      1796144400 |
| `02/29/2024` | `Asia/Bangkok`     | `2024-02-28T17:00:00Z` |      1709139600 |
| `03/10/2024` | `US/Eastern`       | `2024-03-10T05:00:00Z` |      1710046800 |
| `03/11/2024` | `America/New_York` | `2024-03-11T04:00:00Z` |      1710129600 |
| `01/01/1970` | `UTC`              | `1970-01-01T00:00:00Z` |               0 |
| `12/31/2100` | `UTC`              | `2100-12-31T00:00:00Z` |      4133894400 |

1. For each row, log two entries with that local date and timezone.
2. Read back the entries with History using `from=<expected date>` and
   `to=<expected date + 1>`.

**Expected** Each POST returns `201` and both entries have the exact Unix
second in the table. History returns `200` with those two entry IDs for each
one-second window. The New York dates cross a daylight-saving change and
their timestamps differ by 23 hours.

**Automation** [PostgreSQL integration suite][postgres-tests], local-date resolution.

### DATE-02 — Reject invalid and skipped local dates

**Priority** P1 · **Precondition** Client A has empty history.

**Data** Use a standard set. Test `02/29/2025` with `UTC`,
`12/30/2011` with `Pacific/Apia`, `01/01/1970` with `Asia/Bangkok`, and
`01/01/2101` with `UTC`.

1. Log each date and timezone pair.
2. Read Client A's History with no filters.

**Expected** Each write returns `400`. The invalid leap day produces a DTO
validation error. The skipped day and out-of-range UTC instants return
`message: "invalid_workout_date"`. History returns the empty-page response.

**Automation** [PostgreSQL integration suite][postgres-tests], invalid dates.

### LOCK-01 — Prevent overlapping writes and allow a later submission

**Priority** P0 · **Precondition** Both clients have empty history. A tester
has a separate SQL session on the same disposable database as the API.

**Data** `Asia/Bangkok`, `12/02/2026` for the target date and
`12/03/2026` for an independent date. Use a standard set for each request.

1. In the SQL session, substitute Client A's UUID and take the same lock
   the application uses. Keep the transaction open.

   ```sql
   BEGIN;
   SELECT pg_advisory_xact_lock(
     hashtextextended(
       'workout-date:' || '<client-A-uuid>'::uuid::text || ':1796144400',
       0
     )
   );
   ```

2. Log the target date for Client A. Then log the independent date for
   Client A and the target date for Client B.
3. Read Client A's History with `from=1796144400&to=1796144401`.
4. Run `ROLLBACK;` in the SQL session to release the lock. Submit the
   target-date request for Client A twice in succession, then read the same
   history range. Release the SQL transaction during cleanup if a step fails.

**Expected** The overlapping write returns the exact error below. The other
two requests return `201`. Step 3 returns an empty page. After release, both
POSTs return `201` with distinct IDs. The final history response contains
both IDs.

Match the `X-Request-Id` from the `409` response and a `201` response against
their JSON request events. Each ID appears in one completion event with
method `POST`, route `/api/v1/users/:id/workout-entries`, the matching status,
and a duration in milliseconds.

```json
{
  "statusCode": 409,
  "error": "Conflict",
  "message": "someone_is_logging_on_this_date_please_try_later"
}
```

**Automation** [PostgreSQL integration suite][postgres-tests], held advisory lock.

### HIST-01 — Filter history without exposing another client's entries

**Priority** P0 · **Precondition** Both clients have empty history.

**Data** Log the standard set for each row using `Asia/Bangkok`.

| Client | Date         | Exercise           | Group |
| ------ | ------------ | ------------------ | ----- |
| A      | `12/01/2026` | Bench 100%\_ Press | Chest |
| A      | `12/02/2026` | Bench 100%\_ Press | Chest |
| A      | `12/01/2026` | Bench 100xy Press  | Chest |
| A      | `12/01/2026` | Bench 100%\_ Press | Arms  |
| B      | `12/01/2026` | Bench 100%\_ Press | Chest |

1. Read A's History with
   `exerciseName=100%25_&muscleGroup=cHeSt&from=1796058000&to=1796144400`.
   Here `100%25_` decodes to the literal substring `100%_`.
2. Repeat without `to`.
3. Repeat step 1 with `muscleGroup=Che`.
4. Repeat step 1 for Client B.

**Expected** Step 1 returns only A's December 1 Chest entry. Its date equals
the inclusive start. Step 2 adds A's December 2 Chest entry first, followed
by the December 1 entry. The similar name and Arms entry never match these
filters. Step 3 returns the empty-page response. Step 4 returns only B's
matching entry. All four reads return `200`.

**Automation** [PostgreSQL integration suite][postgres-tests], history filters and cursor scope.

### HIST-02 — Page in both directions through backdated and tied workouts

**Priority** P0 · **Precondition** Client A has empty history.

**Data** Using the standard set and `Asia/Bangkok`, log one entry on
`12/03/2026`, two on `12/02/2026`, then one on `12/01/2026`. Label the
December 3 and 1 IDs `Newest` and `Oldest`. Sort the December 2 IDs as
`High` and `Low` by descending UUID.

| Step | History query              | Expected ordered IDs | Expected `nextCursor` |
| ---- | -------------------------- | -------------------- | --------------------- |
| 1    | `?limit=2`                 | Newest, High         | High                  |
| 2    | `?after=<High>&limit=2`    | Low, Oldest          | null                  |
| 3    | `?before=<Low>&limit=2`    | Newest, High         | null                  |
| 4    | `?before=<Oldest>&limit=2` | High, Low            | High                  |
| 5    | `?before=<High>&limit=2`   | Newest               | null                  |

**Expected** All requests return `200` and `message: null`. Steps 1 and 2
together visit each ID once. Steps 4 and 5 move toward newer entries while
every page stays in descending date and UUID order.

**Automation** [PostgreSQL integration suite][postgres-tests], backdated
entries, same-timestamp ordering, and bidirectional traversal.

### HIST-03 — Handle invalid cursors and empty pages

**Priority** P1 · **Precondition** Both clients have empty history.

**Data** Log one Chest entry for A and one for B on the same date. Save
both entry IDs. Use `00000000-0000-4000-8000-000000000099` as a valid,
unmatched UUID in the disposable database.

1. Read A's History with no matching exercise, with the unmatched
   UUID as `after`, with B's ID as `after`, and with A's ID as `after`
   but `muscleGroup=Back`.
2. Read A's History with `after=bad_token`, with `after` and `before` both
   set to A's ID, then with `limit=0`.

**Expected** All reads in step 1 return HTTP `200` and
`{"items":[],"nextCursor":null,"message":"no_workout_entries_found"}`.
Step 2 returns `400` with string messages `invalid_cursor`,
`pagination_cursors_are_mutually_exclusive`, and `invalid_pagination_limit`,
respectively.

**Automation** [PostgreSQL integration][postgres-tests] and
[cursor decorator spec][cursor-tests].

### PR-01 — Rank distinct winners and compare two periods

**Priority** P0 · **Precondition** Client A has empty history.

**Data** Log one `Mixed Bench` entry on each of `12/02/2026`,
`11/08/2026`, and `11/02/2026`, in that order, using `Asia/Bangkok`.
Each entry has `1 × 220 lb`, `25 × 42 kg`, and `10 × 84 kg`.

1. Read PRs with
   `exerciseName=mIxEd%20bEnCh&from=1796083200&compareFrom=1793491200&compareTo=1796083200`.
2. Repeat the request with `unit=lb`.
3. For both responses, compare each record's date and entry ID with the
   IDs from POST.

| Winner                   | Reps | kg weight |  kg value | lb weight |    lb value |
| ------------------------ | ---: | --------: | --------: | --------: | ----------: |
| `heaviestSet`            |    1 | 99.790321 | 99.790321 |       220 |         220 |
| `highestVolumeSet`       |   25 |        42 |      1050 |  92.59415 | 2314.853753 |
| `bestEstimatedOneRepMax` |   10 |        84 |       112 |  185.1883 |  246.917734 |

**Expected** Both requests return `200` with all the values in the table.
The top-level unit is `kg` in step 1 and `lb` in step 2. Primary winners
reference the December 2 entry, timestamp `1796144400`. Comparison winners
reference the November 2 entry, timestamp `1793552400`. The November 8
entry loses the tie because its workout date is later, even though it was
submitted first. Each period echoes its bounds and has `message: null`.
Primary `to` is null.

**Automation** [PostgreSQL integration suite][postgres-tests], independent
ranking winners and comparison dates.

### PR-02 — Resolve zero-weight ties in stone

**Priority** P1 · **Precondition** Client A has empty history.

**Data** Log two `Unloaded Squat` entries in one batch for `12/02/2026`
in `Asia/Bangkok`. The first entry has ordered sets
`6 × 0 st` and `12 × 0 kg`. The second has `15 × 0 lb`.

1. Confirm both entries saved and the first entry has the lower UUID.
2. Read PRs with
   `exerciseName=Unloaded%20Squat&from=1796144400&to=1796144401&unit=st`.

**Expected** HTTP `200`, unit `st`, and three records with
`value: 0`, `weight: 0`, `reps: 6`, `date: 1796144400`, and the first
entry ID. The lower entry ID and first set position break the ties.
`comparison` is null.

**Automation** [PostgreSQL integration suite][postgres-tests], zero-weight tie fixture.

### PR-03 — Handle missing records and invalid comparisons

**Priority** P1 · **Precondition** Client A has empty history.

**Data** Log one `Bench Press` entry with a standard set on
`12/02/2026` in `Asia/Bangkok`.

1. Read PRs with `exerciseName=Bench`.
2. Read PRs with
   `exerciseName=Bench%20Press&compareFrom=1793491200&compareTo=1796083200`.
3. Repeat step 2 with only `compareFrom`, then with equal comparison bounds.

**Expected** Step 1 returns `200`, `unit: "kg"`, `comparison: null`, and
an empty primary period with null bounds. Step 2 returns `200` with a
populated primary period and an empty comparison that echoes its bounds.
In either empty period, all three record fields are null and
`message: "no_personal_records_found"`. Step 3 returns `400` for each
invalid comparison.

**Automation** [Records query][records-tests] and [PostgreSQL integration][postgres-tests].

### ERR-01 — Verify the public error response contract

**Priority** P0 · **Precondition** Client A has empty history.

**Data** Use `12/02/2026` with `UTC` and a valid `Bench Press` fixture
except where the steps specify a change.

1. Call History using `client` as the path ID.
2. Log a valid batch first without `Timezone`, then with `Timezone: Mars/Olympus`.
3. Log `{"date":"12/02/2026","entries":[]}`.
4. Log one Bench Press entry with two sets,
   `{"reps":0,"weight":-1,"unit":"kg"}` and
   `{"reps":8,"weight":-2,"unit":"lb"}`.
5. Read Client A's History.
6. Check the `409` response shown in **LOCK-01** while its lock is held.

**Expected** Steps 1–4 return HTTP `400` with `statusCode: 400` and
`error: "Bad Request"`. The remaining fields are as follows. Step 5 returns
the empty-page response with HTTP `200`. Step 6 returns HTTP `409`.

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "id_param_must_be_uuid"
}
```

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "invalid_timezone_header"
}
```

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["entries_must_contain_at_least_1_elements"]
}
```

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
    },
    {
      "key": "weight_must_not_be_less_than_0",
      "property": "entries.0.sets.1.weight"
    }
  ]
}
```

**Automation** [HTTP contract suite][http-tests] and
[PostgreSQL integration suite][postgres-tests].

## Staging release verification

| ID     | Priority | Execution            | Steps and expected outcome                                                                                                                                                                                                                                                                                                          |
| ------ | -------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REL-01 | P0       | Manual and automated | Start a fresh Compose database. Run `yarn migration:run` before starting the candidate. Expect all five migrations to apply at the current revision. Confirm health and complete the logging, history, and PR smoke checks.                                                                                                         |
| REL-02 | P0       | Manual               | Restore a disposable copy of the supported previous schema with representative kg and lb rows. Follow the release migration order in the README. Apply pending migrations and repeat `yarn migration:run`. Expect the second run to apply nothing. Existing workout IDs, sets, and PRs remain readable. Verify a new st submission. |
| REL-03 | P0       | Manual and automated | Request `GET /health`, `GET /docs`, and `GET /docs/openapi.json` under the configured API prefix. Expect 200, `{"status":"ok"}` from health, a working Scalar UI, and an OpenAPI document describing all three workout endpoints and `kg`, `lb`, and `st`. Complete LOG-01 and verify the corresponding PR.                         |
| REL-04 | P0       | Manual and automated | On a disposable schema, log an st set and attempt to revert the migration that removed the unit check. Expect the revert to fail and the row to remain readable. On a separate copy with only kg and lb rows, verify the revert succeeds, restores the original check, and can be reapplied.                                        |
| REL-05 | P0       | Automated            | Run `yarn check`, `yarn build`, and `yarn test:coverage` with PostgreSQL available. Expect successful exits and at least 90% global coverage for statements, branches, functions, and lines. Save the logs and coverage summary.                                                                                                    |

See the [migration notes](../README.md#migrations) and
[PostgreSQL test setup](../README.md#postgresql-verification).

### PERF-01 — Verify history and PR plans at 50,000 entries

**Priority** P1 · **Precondition** PostgreSQL is available for the test suite.
Use a representative staging configuration and record the database version,
hardware, and storage.

**Data** The benchmark creates 50,000 entries and 150,000 sets for one client.

1. Run `WORKOUT_POSTGRES_BENCHMARK=1 yarn test:integration`. In PowerShell,
   set `$env:WORKOUT_POSTGRES_BENCHMARK = '1'` before running the Yarn command.
2. Review the emitted `EXPLAIN (ANALYZE, BUFFERS)` for the following
   operations. Record execution time, row counts, and buffer or temporary
   block activity.

   | Plan                                    | Expected evidence                                                                             |
   | --------------------------------------- | --------------------------------------------------------------------------------------------- |
   | Late history page                       | Uses `IDX_WorkoutEntry_userId_date_id` for the cursor scan.                                   |
   | Load a 10-entry page                    | Uses the entry/position index for set lookup. The fixture joins 30 sets for those 10 entries. |
   | Selective exercise substring            | Uses `IDX_WorkoutEntry_exercise_trigram`.                                                     |
   | Two PR periods, 250 matching entries    | Uses `IDX_WorkoutEntry_exercise_lookup`.                                                      |
   | Two PR periods, 45,000 matching entries | Uses top-N ranking for the metric winners.                                                    |

3. Compare observed timings with the release's agreed latency target, if one
   exists. Record the workload and measurement type alongside the numbers.

**Expected** The automated plan assertions pass. Record the observed timings
and any regression against a comparable run. If there is no agreed latency
target, record the measurements without assigning a latency pass. The
[sample timings](../README.md#postgresql-verification) are database execution
times for one client and serve as historical context.

**Automation** [PostgreSQL integration suite][postgres-tests], opt-in benchmark.

## Execution record

Copy a row per executed case. Use Pending, Pass, Fail, or Blocked for the
result. Attach the request and response, database evidence when relevant, and
the test or benchmark output. Record any unresolved P0/P1 defects and their
release disposition.

| Case ID | Build ID | Environment | Tester | Result | Evidence | Defect reference |
| ------- | -------- | ----------- | ------ | ------ | -------- | ---------------- |
|         |          |             |        |        |          |                  |

[http-tests]: ../src/core/tests/http.integration.spec.ts
[postgres-tests]: ../src/workout-entries/tests/workout.postgres.integration.spec.ts
[batch-tests]: ../src/workout-entries/http/dto/logging-batch.dto.spec.ts
[entry-tests]: ../src/workout-entries/http/dto/logging-entry.dto.spec.ts
[set-tests]: ../src/workout-entries/http/dto/logging-set.dto.spec.ts
[cursor-tests]: ../src/core/tests/cursor-pagination.decorator.spec.ts
[records-tests]: ../src/workout-entries/http/dto/records.query.spec.ts

## Automated coverage reference

Jest discovers `*.spec.ts` under `src/`. Unit specs are named after the
implementation they exercise. Integration specs use `.integration.spec.ts`
and group related endpoint, database, and migration scenarios.

- `yarn test:unit` runs the unit specs without PostgreSQL.
- `yarn test:integration` runs the HTTP and PostgreSQL integration suites.
- `yarn test:coverage` runs both groups and enforces at least 90% globally
  for statements, branches, functions, and lines across all production
  TypeScript in `src/`. Open `coverage/index.html` for the report.

See [PostgreSQL verification](../README.md#postgresql-verification) for the
database setup and optional benchmark flag.

### HTTP and API contract

[HTTP suite](../src/core/tests/http.integration.spec.ts)

| Area                      | Cases exercised                                                                                                                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Logging validation        | Rejects an empty batch with a single snake_case message. For several invalid set fields, returns structured keys and dotted property paths with array indexes.                                                                        |
| Path IDs                  | Rejects a non-UUID on logging, history, and PR routes with the same HTTP `400` body.                                                                                                                                                  |
| Query validation          | Rejects a limit written in scientific notation, an unknown history field, a history `unit` parameter, and an invalid PR unit.                                                                                                         |
| Timezone header           | Missing header returns HTTP `400` with `invalid_timezone_header`.                                                                                                                                                                     |
| Health                    | Current route returns liveness and Helmet headers. The old unprefixed health URL returns HTTP `404`.                                                                                                                                  |
| Scalar renderer           | Passes configuration to Scalar. Both lowercase and uppercase docs routes serve HTML with the pinned bundle, public JSON URL, and matching CSP nonce.                                                                                  |
| Public OpenAPI            | Includes health and all three workout operations, UUID path and pagination metadata, the required timezone header, timestamp limits and comparison fields, and the batch date and nested set schemas. The history query omits `unit`. |
| OpenAPI response examples | Publishes example entries, pagination cursors, PR metrics, and supported unit enums on requests and responses.                                                                                                                        |

### Unit tests

#### Workout behavior

| Spec                                                                                           | Cases exercised                                                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Workout service](../src/workout-entries/services/workout.service.spec.ts)                     | Acquires the lock through the transaction manager before writing, forwards history filters and pagination, reports empty history, maps tagged PR periods, and preserves zero as a comparison start.                                                                                                  |
| [Workout service helper](../src/workout-entries/services/workout.service.helper.spec.ts)       | Normalizes kg, lb, and st with decimal precision, including zero and fractional inputs. Resolves leap dates, daylight-saving offsets, and UTC boundaries. Rejects skipped days and out-of-range instants. Maps stored numeric strings to response numbers and builds populated and empty PR periods. |
| [Workout assertion service](../src/workout-entries/services/workout.assertion.service.spec.ts) | Accepts an acquired lock and throws the conflict message when the lock is unavailable.                                                                                                                                                                                                               |
| [Logging batch DTO](../src/workout-entries/http/dto/logging-batch.dto.spec.ts)                 | Validates a leap day, null and invalid dates, and empty, maximum, and oversized batches. Transforms nested entries into DTOs.                                                                                                                                                                        |
| [Logging entry DTO](../src/workout-entries/http/dto/logging-entry.dto.spec.ts)                 | Checks label length, empty labels, null characters, optional muscle group, and empty, maximum, and oversized sets. Transforms sets into DTOs.                                                                                                                                                        |
| [Logging set DTO](../src/workout-entries/http/dto/logging-set.dto.spec.ts)                     | Checks supported units and inclusive weight and rep limits. Rejects unsupported units, strings, null, fractional reps, negative values, and non-finite weights.                                                                                                                                      |
| [History query](../src/workout-entries/http/dto/history.query.spec.ts)                         | Accepts literal wildcard characters and shared pagination fields under the DTO allowlist. Rejects empty filters and a unit override.                                                                                                                                                                 |
| [Period query](../src/workout-entries/http/dto/period.query.spec.ts)                           | Accepts missing bounds, one-sided ranges, and Unix second zero. Rejects invalid timestamps, equal bounds, and reversed bounds.                                                                                                                                                                       |
| [Records query](../src/workout-entries/http/dto/records.query.spec.ts)                         | Defaults to kg, accepts st, parses comparison seconds including zero, and rejects incomplete or invalid periods, unknown units, and empty names.                                                                                                                                                     |

PR calculations run in PostgreSQL. The integration suite verifies the actual
SQL rankings for heaviest set, set volume, and Epley estimated 1RM, including
ties and requested-unit conversion.

#### Core helpers, decorators, and validation

| Spec                                                                              | Cases exercised                                                                                                                                                                                                  |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [ID decorator](../src/core/tests/id.decorator.spec.ts)                            | Resolves default and custom parameter names, accepts the configured UUID version, and rejects malformed IDs and mismatched versions.                                                                             |
| [ID helper](../src/core/tests/id.helper.spec.ts)                                  | Generates distinct UUIDv7 IDs.                                                                                                                                                                                   |
| [Cursor decorator](../src/core/tests/cursor-pagination.decorator.spec.ts)         | Checks default, capped, and minimum limits, forward and backward UUIDs, custom query names, DTO allowlist behavior, Swagger metadata, malformed or repeated arguments, and mutually exclusive cursor directions. |
| [Timezone decorator](../src/core/tests/timezone.decorator.spec.ts)                | Resolves canonical and aliased zones, rejects missing or malformed values and unsupported runtime zones, and propagates unexpected runtime errors.                                                               |
| [Date decorator](../src/core/tests/is-date.decorator.spec.ts)                     | Validates padded calendar dates and leap years and rejects malformed and impossible dates.                                                                                                                       |
| [Allowed string decorator](../src/core/tests/is-allowed-string.decorator.spec.ts) | Accepts well-formed Unicode and rejects non-strings, null characters, and unpaired surrogates.                                                                                                                   |
| [Timestamp decorators](../src/core/tests/timestamp.decorator.spec.ts)             | Checks epoch and upper bounds, parses integer query strings, rejects malformed and fractional values, and requires a later end when both bounds are numeric.                                                     |
| [Timestamp helper](../src/core/tests/timestamp.helper.spec.ts)                    | Tests Unix seconds, conversion to Date around the epoch, calendar-string parsing, and invalid or absent values.                                                                                                  |
| [Timestamp transformer](../src/core/tests/timestamp.transformer.spec.ts)          | Preserves null and undefined, converts integer seconds to Date, and rounds fractional database values to whole seconds.                                                                                          |
| [CSV query helper](../src/core/tests/csv-query.helper.spec.ts)                    | Trims and combines repeated values, drops blank segments, converts primitives, and preserves structured values for validation.                                                                                   |
| [Trim pipe](../src/core/tests/trim-data.pipe.spec.ts)                             | Trims strings in nested arrays and objects without mutating the input and preserves class instances.                                                                                                             |
| [Validation configuration](../src/config/tests/validate.config.spec.ts)           | Checks nested DTO transformation, unknown keys, unrecognized values, single and multiple error shapes, and first failed rule per field.                                                                          |
| [Upload limits](../src/config/tests/multer.config.spec.ts)                        | Accepts the allowed file count and rejects requests above the file count or size limit.                                                                                                                          |

#### Startup and shared infrastructure

- [Application entry point](../src/main.spec.ts) and [bootstrap](../src/core/bootstraps/bootstrap.spec.ts)
  check initialization order, startup failure, Express header setup, and the configured port.
- [Environment](../src/config/tests/env.config.spec.ts),
  [database](../src/config/tests/database.config.spec.ts), and
  [ORM configuration](../src/config/tests/orm.config.spec.ts) check runtime settings,
  defaults, missing credentials, invalid ports and prefixes, selected database,
  TLS, startup schema behavior, and CLI data source wiring.
- [CORS configuration](../src/config/tests/security.config.spec.ts) covers the
  timezone header, allowlist matches and mismatches, nested wildcard domains,
  missing origin, mixed rules, and origin normalization.
- [Environment parser](../src/libs/env-parser/tests) covers nested configuration,
  formatted error output, booleans, numbers and big integers, JSON collections,
  dates, null and missing inputs, defaults, transformations, and unsupported types.
- [TypeORM helper](../src/libs/typeorm-helper/tests) covers custom repository
  metadata and injection, data-source registration and factories, bound manager
  delegation, lookup errors, writes, count, and existence checks.
- [Migration helpers](../src/libs/typeorm-migration/tests) cover type and constraint
  builders, defaults and overrides, rollback runner binding, sequential schema
  operations, and failure propagation.
- [Swagger helper](../src/libs/swagger-helper/tests) covers public routing metadata,
  permission and global parameter decorators, security grouping, schema references,
  private documentation routing, and module registration.

### PostgreSQL integration

[Workout PostgreSQL suite](../src/workout-entries/tests/workout.postgres.integration.spec.ts)

#### Migrations, transactions, and units

- Applies, reverts, and reapplies migrations in a temporary schema. Verifies
  removal and restoration of the unit check, and confirms that restoring the
  retired request table produces an empty table.
- Holds the advisory lock from a separate connection. An overlapping write
  for the same client and date gets HTTP `409`, while other clients and dates
  can write. After lock release, successive same-date submissions both
  succeed and receive distinct IDs.
- Verifies exact decimal pound normalization in PostgreSQL, original values
  in responses, entry and set order, and set inserts in chunks of 100.
  Exercises totals of 100 and 201 sets, with chunk sizes `[100]` and
  `[100, 100, 1]`.
- Forces the second set insert to fail. The entry and previous set insert
  roll back. History stays empty and retrying after removing the test
  constraint succeeds for the same date.
- Logs mixed `kg`, `lb`, and `st` sets, verifies normalization and original
  units in history, converts PRs to stone, and verifies that reverting
  the unit migration with stored stone sets fails safely.

#### Invalid requests and timezone handling

| Group                 | Cases                                                                                                                                                                                                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entry and set fields  | Date inside an entry, blank exercise name, unpaired Unicode surrogate in the exercise name, null character in the muscle group, weight larger than the allowed maximum, empty sets, unsupported unit, zero reps, negative weight, and unknown set field.                                          |
| Batch body and date   | Null, empty, ISO-formatted, missing leading zero, impossible leap-day, impossible April date, year zero, and numeric date values. Also missing date, a bad second entry, a JSON string as an entry, too many entries, unknown batch field, array as the root, and a standalone entry as the root. |
| Header values         | Unsupported IANA zone, raw offset, combined timezone values, and prototype-like name.                                                                                                                                                                                                             |
| Accepted local dates  | Bangkok leap day, New York spring transition through the `US/Eastern` alias and the canonical zone, São Paulo shifted midnight, Havana repeated midnight, and UTC dates at the beginning of 1970 and the end of 2100. The same resolved instant applies to both entries of each batch.            |
| Rejected local dates  | Skipped day in Pacific/Apia, Bangkok local midnight before the supported UTC range, and a UTC date in 2101.                                                                                                                                                                                       |
| Date query boundaries | Rejects negative, fractional, out-of-range, and millisecond values. Accepts Unix second zero in a comparison.                                                                                                                                                                                     |
| Label length          | Accepts 200 Unicode characters. Rejects oversized exercise and muscle-group labels on write and an oversized exercise filter on history and PR reads.                                                                                                                                             |

#### History and personal records

- Pages in both directions by workout date for backdated submissions.
  Preserves the ID tie-break across identical timestamps and database
  precision across fractional timestamps that round to the same API date.
- Checks literal percent and underscore matching, exact case-insensitive
  muscle group filtering, inclusive start and exclusive end bounds,
  identical-date pagination, and preservation of original set values.
- Checks empty pages for unknown, other-user, and filter-mismatched cursors.
  Rejects malformed cursors, simultaneous cursor directions, and invalid
  date ranges.
- Exercises case-insensitive exact exercise lookup, different winners for
  weight, volume, and Epley estimated 1RM, earliest-date tie breaking,
  primary and comparison periods, conversion to pounds, a missing comparison
  bound, and the three null records and message for an unmatched exercise.
- Confirms that zero-weight sets produce valid records and that entry ID
  and set position break ties when every score is zero on the same date.

#### Query-plan benchmark

The optional fixture creates 50,000 entries and 150,000 sets for one user.

- Checks the default 10-entry page and the 1,000-entry cap.
- Verifies a late page uses the client/date/ID index and the join loads
  30 sets for the 10 returned entries.
- Verifies a selective substring uses the trigram index.
- Checks the exact-exercise index for two-period PRs across 250 matching
  entries, and top-N ranking across 45,000 matching entries.

See [sample database timings](../README.md#postgresql-verification).
