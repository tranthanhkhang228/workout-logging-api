# Weight units

The logging and personal records endpoints support these unit tokens.

| API token | Unit     | Kilograms per unit |
| --------- | -------- | -----------------: |
| `kg`      | Kilogram |                  1 |
| `lb`      | Pound    |         0.45359237 |
| `st`      | Stone    |         6.35029318 |

At logging time the DTO validates the unit and accepts a numerical weight
from 0 to 1,000 in that unit. Math.js supplies the conversion factors as
decimal strings and Decimal.js multiplies the original value by the factor.
Math.js calls the stone unit `stone`. API requests and responses use `st`.

PostgreSQL stores `weight` and `weightKg` as `numeric`, with the original
unit in a `text` column. For example, a submitted weight of `2 st` returns:

```json
{ "reps": 8, "weight": 2, "unit": "st", "weightKg": 12.70058636 }
```

POST and history return the stored original weight and unit together with
`weightKg`. PostgreSQL ranks PR candidates using the normalized weight,
then converts only the winners to the requested `unit`. The default is
`kg`, and returned PR values are rounded to six decimal places.

See [schema and constraints](schema.md#workoutset).
