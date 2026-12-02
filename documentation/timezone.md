# Timezone handling

## Log a local workout date

Send `date` in `MM/DD/YYYY` with the `Timezone` header on a logging request.
The header uses an IANA timezone such as `Asia/Bangkok`. The API resolves
supported aliases, validates the calendar date, and uses Day.js to find the
start of that day in the zone. For example, `12/02/2026` in `Asia/Bangkok`
resolves to `2026-12-01T17:00:00Z`, or Unix second `1796144400`. Every
entry in the batch uses that instant.

The start of day follows the timezone's historical rules, including changes
around midnight. A date that was skipped entirely in the zone is rejected.
The resulting instant must fit the supported UTC range.

## Store and return instants

PostgreSQL stores `date` as `timestamptz` and connections use UTC. The stored
value represents an instant. The original timezone and local date label
are not stored separately. The API returns `date` as integer Unix seconds.
History and POST responses round legacy fractional seconds to the nearest
second, while PR responses floor them to whole seconds. Cursor comparison
uses the original timestamp precision. The current POST flow saves only
whole-second instants.

History and PR date filters accept integer Unix seconds from `0` through
`4133980799`, covering UTC years 1970–2100. The start is inclusive and the end
is exclusive. When supplied together, the start must precede the end.
A comparison requires both bounds.

## Display and filter in the frontend

Display the timestamp using the client's current timezone. JavaScript
`Date` expects milliseconds, so multiply the API value by 1,000.

```js
const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const dateLabel = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeZone: timezone
}).format(new Date(entry.date * 1000));
```

A client in a different timezone may see a different calendar date for the
same instant. For a local date-range picker, convert the start of the first
day and the start of the day after the last day to Unix seconds in the
chosen timezone. Resolve each boundary separately so daylight-saving
changes are reflected in the offset.

See [logging and date filters](../README.md#api-documentation).
