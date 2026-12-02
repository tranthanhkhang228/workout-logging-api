# Database schema

The deployed schema has two workout tables. PostgreSQL stores timestamps as
`timestamptz`, weights as `numeric`, and primary keys as UUIDs. The API
generates UUIDv7 IDs. The database default supports inserts that omit an ID.

## WorkoutEntry

One row represents one exercise logged for a client on a resolved workout day.

| Column                   | Type             | Meaning                                                 |
| ------------------------ | ---------------- | ------------------------------------------------------- |
| `id`                     | `uuid`           | Primary key                                             |
| `userId`                 | `text`           | Client UUID received in the API path                    |
| `date`                   | `timestamptz`    | Start of the submitted local day resolved to an instant |
| `exerciseName`           | `text`           | Submitted exercise label after trimming                 |
| `muscleGroup`            | `text`, nullable | Optional exercise metadata                              |
| `createdAt`, `updatedAt` | `timestamptz`    | Row audit timestamps                                    |

The API validates client IDs. The schema stores them without a foreign key
to a user table. Exercise names and muscle-group labels are free text. History
uses a case-insensitive substring for the exercise name, and PRs use
case-insensitive equality. History matches muscle groups by case-insensitive
equality.

## WorkoutSet

Each entry owns its sets. The `entryId` foreign key references
`WorkoutEntry.id` with `ON DELETE CASCADE`. The unique constraint on
`(entryId, position)` enforces set order and supports lookups by entry ID.

| Column                   | Type          | Meaning                           |
| ------------------------ | ------------- | --------------------------------- |
| `id`                     | `uuid`        | Primary key                       |
| `entryId`                | `uuid`        | Owning entry                      |
| `position`               | `integer`     | Zero-based order within the entry |
| `reps`                   | `integer`     | Repetition count                  |
| `weight`                 | `numeric`     | Original weight                   |
| `unit`                   | `text`        | Original unit                     |
| `weightKg`               | `numeric`     | Normalized weight in kilograms    |
| `createdAt`, `updatedAt` | `timestamptz` | Row audit timestamps              |

Database checks enforce nonnegative positions and weights and positive rep
counts. The API validates the allowed unit tokens and applies the request
size and value limits. See [weight units](weight-unit.md).

## Indexes and write design

| Index or constraint                 | Purpose                                                               |
| ----------------------------------- | --------------------------------------------------------------------- |
| `IDX_WorkoutEntry_userId_date_id`   | Client-scoped date and ID pagination                                  |
| `IDX_WorkoutEntry_exercise_lookup`  | Exact normalized exercise lookup by client and date for PRs           |
| `IDX_WorkoutEntry_muscleGroup`      | Exact normalized muscle-group history filter by client and date       |
| `IDX_WorkoutEntry_exercise_trigram` | GIN index on the lowercase exercise name for literal substring search |
| `UQ_WorkoutSet_entryId_position`    | Set lookup by entry ID and unique positions                           |

Logging writes entries and sets in one transaction. A transaction-scoped
advisory lock keyed by client and resolved workout instant rejects
overlapping writes to that same instant. Later submissions append entries.
The earlier `WorkoutRequest` table for retry keys was removed by a migration.

## Current caching strategy

History and PRs query PostgreSQL directly. There is no application result
cache or persistent materialized view. The PR query materializes the
candidate sets within one SQL statement so each period can reuse its
candidates for three rankings. Both periods use the same database snapshot.
Newly committed workouts are available on the next request.

## Proposed PR summaries

For workloads that can tolerate a few minutes of delay, maintain an
incremental summary table with the three winning sets per client, normalized
exercise name, and UTC day. Keep each winner's score, normalized weight,
reps, timestamp, entry ID, and set position. Those fields preserve the
current scoring and tie-break order.

- Insert a durable job in the workout transaction for each affected day.
  A worker can combine duplicate jobs, retry safely, and refresh only the
  affected keys. Backdated writes enqueue their historical day.
- For each requested period, rank the daily winners for complete UTC days
  alongside the raw sets for partial boundary days. Preserve the existing
  inclusive start and exclusive end. Convert to the requested unit after
  ranking. The boundary-day reads can include recent commits before full-day
  summaries catch up.
- Backfill existing workouts in batches before serving summaries for those
  histories. Measure the age of the oldest pending job to check whether
  the API meets its freshness target. An all-time summary can serve a
  frequent all-time query with one lookup.

A native PostgreSQL materialized view can simplify reads. A full refresh
reruns its defining query, which makes regular refreshes expensive at fleet
scale. The summary table design is a proposal. Current reads calculate the
winners from committed workout rows.
[PostgreSQL refresh documentation](https://www.postgresql.org/docs/18/sql-refreshmaterializedview.html)

See [migration workflow](../README.md#migrations) and
[database conventions](../docs/database-conventions.md).
