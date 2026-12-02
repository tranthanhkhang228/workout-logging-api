import { EntityManager } from 'typeorm';
import { BaseRepository, CustomRepository } from '~/libs/typeorm-helper';
import { generateId } from '~/core/helpers/id.helper';
import { POUNDS_TO_KG } from '~/workout-entries/constants/workout.constant';
import { WorkoutEntryEntity } from '~/workout-entries/entities/workout-entry.entity';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';
import { HistoryQuery } from '~/workout-entries/http/dto/history.query';
import { LoggingEntryDto } from '~/workout-entries/http/dto/logging-entry.dto';
import { WorkoutEntryResponse } from '~/workout-entries/http/responses/workout-entry.response';
import { WorkoutCursor } from '~/workout-entries/types/workout-cursor.type';
import { WorkoutPage } from '~/workout-entries/types/workout-page.type';

@CustomRepository(WorkoutEntryEntity)
export class WorkoutEntryRepository extends BaseRepository<WorkoutEntryEntity> {
  async logEntries(
    manager: EntityManager,
    userId: string,
    entries: LoggingEntryDto[]
  ): Promise<WorkoutEntryResponse[]> {
    const batch = entries.map((entry) => ({
      ...entry,
      id: generateId(),
      sets: entry.sets.map((set, position) => ({
        ...set,
        id: generateId(),
        position
      }))
    }));

    await manager.query(
      `
      INSERT INTO "WorkoutEntry" (id, "userId", date, "exerciseName", "muscleGroup")
      SELECT id, $2, date, "exerciseName", "muscleGroup"
      FROM jsonb_to_recordset($1::jsonb) AS entry(
        id uuid, date timestamptz, "exerciseName" text, "muscleGroup" text
      )
    `,
      [JSON.stringify(batch), userId]
    );

    await manager.query(
      `
      INSERT INTO "WorkoutSet" (id, "entryId", position, reps, weight, unit, "weightKg")
      SELECT set.id, entry.id, position, reps, weight, unit,
        CASE WHEN unit = 'lb' THEN weight * $2::numeric ELSE weight END
      FROM jsonb_to_recordset($1::jsonb) AS entry(id uuid, sets jsonb)
      CROSS JOIN LATERAL jsonb_to_recordset(entry.sets) AS set(
        id uuid, position integer, reps integer, weight numeric, unit text
      )
    `,
      [JSON.stringify(batch), POUNDS_TO_KG]
    );

    return this.readEntries(
      manager,
      batch.map(({ id }) => id)
    );
  }

  async history(
    userId: string,
    filters: HistoryQuery,
    cursor?: WorkoutCursor
  ): Promise<WorkoutPage> {
    const { from, to, exerciseName, muscleGroup, limit, unit } = filters;
    const parameters: (string | number)[] = [userId, limit + 1];
    const bind = (value: string): string => `$${parameters.push(value)}`;
    const conditions = ['"userId" = $1'];
    if (from !== undefined)
      conditions.push(`date >= ${bind(from)}::timestamptz`);
    if (to !== undefined) conditions.push(`date < ${bind(to)}::timestamptz`);
    if (exerciseName !== undefined) {
      const literal = exerciseName.replace(/[\\%_]/g, '\\$&');
      conditions.push(
        `lower("exerciseName") LIKE lower(${bind(`%${literal}%`)})`
      );
    }
    if (muscleGroup !== undefined) {
      conditions.push(`lower("muscleGroup") = lower(${bind(muscleGroup)})`);
    }
    if (cursor) {
      conditions.push(
        `(date, id) < (${bind(cursor.date)}::timestamptz, ${bind(cursor.id)}::uuid)`
      );
    }
    const rows = await this.manager.query<Pick<WorkoutEntryEntity, 'id'>[]>(
      `
      SELECT id FROM "WorkoutEntry"
      WHERE ${conditions.join(' AND ')}
      ORDER BY date DESC, id DESC
      LIMIT $2
    `,
      parameters
    );
    const entries = await this.readEntries(
      this.manager,
      rows.slice(0, limit).map(({ id }) => id),
      unit
    );
    return { entries, hasMore: rows.length > limit };
  }

  private async readEntries(
    manager: EntityManager,
    ids: string[],
    unit?: WeightUnitEnum
  ): Promise<WorkoutEntryResponse[]> {
    if (ids.length === 0) return [];

    return manager.query<WorkoutEntryResponse[]>(
      `
      SELECT entry.id, "userId",
        to_char(date AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS date,
        "exerciseName", "muscleGroup", measurements.sets
      FROM unnest($1::uuid[]) WITH ORDINALITY AS page(id, ordinal)
      JOIN "WorkoutEntry" AS entry ON entry.id = page.id
      CROSS JOIN LATERAL (
        SELECT jsonb_agg(jsonb_build_object(
          'reps', reps,
          'weight', CASE
            WHEN $2::text IS NULL OR $2 = unit THEN weight
            WHEN $2 = 'kg' THEN round("weightKg", 6)
            ELSE round(round("weightKg", 30) / $3::numeric, 6)
          END,
          'unit', coalesce($2, unit),
          'weightKg', "weightKg"
        ) ORDER BY position) AS sets
        FROM "WorkoutSet" WHERE "entryId" = entry.id
      ) AS measurements
      ORDER BY page.ordinal
    `,
      [ids, unit ?? null, POUNDS_TO_KG]
    );
  }
}
