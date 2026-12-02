# Cursor pagination

History always returns entries by `date DESC, id DESC`. The stored workout
date is the primary sort key. The UUID breaks ties when workouts share an
instant. A workout logged today for an earlier date appears at its workout date.

## Navigate a page

- Omit both cursor parameters to start at the newest end. Use `limit` to set
  the page size. The default is 10 and values above 1,000 are capped at 1,000.
- Use `after=<id>` to fetch older entries or `before=<id>` to fetch newer
  entries. Supply at most one cursor. The cursor is the entry UUID.
- Follow `nextCursor` with the same parameter and filters. A null value means
  there are no more rows in that direction. To switch directions, use the
  first returned item's ID for `before` or the last item's ID for `after`.

For example, assume the sorted entries are A, B, C, D, and E from newest to
oldest, with a limit of 2. The initial page is A and B and returns B as
`nextCursor`. `after=B` returns C and D. To go back toward newer entries
from that page, send `before=C` to get A and B. The response stays newest
first in either direction.

Malformed cursors, simultaneous `after` and `before`, and invalid limits
return HTTP `400`. A valid UUID that does not identify an entry for the same
client and filters returns HTTP `200` with empty `items`, null
`nextCursor`, and `message: "no_workout_entries_found"`.

## Database behavior

The query resolves the cursor's exact PostgreSQL timestamp under the same
client and filters. It compares the `(date, id)` tuple against the anchor,
using the client, date, and ID index. For a `before` page, it reads the
nearest newer entries first and reverses the page for the response. It
fetches one extra ID to detect a continuation. Only IDs on the returned page
are joined to retrieve their sets.

Each request reads the current database state. New or backdated writes can
change what subsequent pages contain. Restart from the newest end to refresh
the view.

See [database indexes](schema.md#indexes-and-write-design).
