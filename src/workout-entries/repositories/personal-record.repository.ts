import { BaseRepository, CustomRepository } from '~/libs/typeorm-helper';
import { POUNDS_TO_KG } from '~/workout-entries/constants/workout.constant';
import { WorkoutSetEntity } from '~/workout-entries/entities/workout-set.entity';
import { RecordsQuery } from '~/workout-entries/http/dto/records.query';
import { RecordPeriodResult } from '~/workout-entries/types/record-period-result.type';

@CustomRepository(WorkoutSetEntity)
export class PersonalRecordRepository extends BaseRepository<WorkoutSetEntity> {
  async records(
    userId: string,
    query: RecordsQuery
  ): Promise<RecordPeriodResult[]> {
    const { exerciseName, from, to, compareFrom, compareTo, unit } = query;
    const periods = [
      { from, to },
      ...(compareFrom !== undefined
        ? [{ from: compareFrom, to: compareTo }]
        : [])
    ];

    return this.manager.query<RecordPeriodResult[]>(
      `
      WITH winners AS (
        SELECT bounds.period, winner.*
        FROM unnest($3::double precision[], $4::double precision[]) WITH ORDINALITY
          AS bounds(start_date, end_date, period)
        CROSS JOIN LATERAL (
          WITH candidates AS MATERIALIZED (
            SELECT entry.id, entry.date, set.reps, set."weightKg", set.position
            FROM "WorkoutEntry" AS entry
            JOIN "WorkoutSet" AS set ON set."entryId" = entry.id
            WHERE entry."userId" = $1 AND lower(entry."exerciseName") = lower($2)
              AND entry.date >= coalesce(to_timestamp(start_date), '-infinity'::timestamptz)
              AND entry.date < coalesce(to_timestamp(end_date), 'infinity'::timestamptz)
          )
          (SELECT 1 AS metric, "weightKg" AS score, candidates.* FROM candidates
            ORDER BY score DESC, date, id, position LIMIT 1)
          UNION ALL
          (SELECT 2 AS metric, "weightKg" * reps AS score, candidates.* FROM candidates
            ORDER BY score DESC, date, id, position LIMIT 1)
          UNION ALL
          (SELECT 3 AS metric, "weightKg" * (30::numeric + reps) AS score, candidates.* FROM candidates
            ORDER BY score DESC, date, id, position LIMIT 1)
        ) AS winner
      ), formatted AS (
        SELECT period, metric, jsonb_build_object(
          'value', round(round(score, 30) / (units.factor * CASE WHEN metric = 3 THEN 30 ELSE 1 END), 6),
          'weight', round(round("weightKg", 30) / units.factor, 6),
          'reps', reps,
          'date', floor(extract(epoch FROM date)),
          'entryId', id
        ) AS record
        FROM winners
        CROSS JOIN (SELECT CASE WHEN $5 = 'lb' THEN $6::numeric ELSE 1 END AS factor) AS units
      )
      SELECT period::int,
        (jsonb_agg(record) FILTER (WHERE metric = 1))->0 AS "heaviestSet",
        (jsonb_agg(record) FILTER (WHERE metric = 2))->0 AS "highestVolumeSet",
        (jsonb_agg(record) FILTER (WHERE metric = 3))->0 AS "bestEstimatedOneRepMax"
      FROM formatted GROUP BY period
    `,
      [
        userId,
        exerciseName,
        periods.map((period) => period.from ?? null),
        periods.map((period) => period.to ?? null),
        unit,
        POUNDS_TO_KG
      ]
    );
  }
}
