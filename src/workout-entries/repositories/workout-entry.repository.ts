import { EntityManager } from 'typeorm';
import { BaseRepository, CustomRepository } from '~/libs/typeorm-helper';
import { generateId } from '~/core/helpers/id.helper';
import { POUNDS_TO_KG } from '../constants/workout.constant';
import { WorkoutEntryEntity } from '../entities/workout-entry.entity';
import { WeightUnitEnum } from '../enums/weight-unit.enum';
import { HistoryDto, WorkoutEntryDto } from '../http/dto/workout.dto';
import { WorkoutEntryResponse } from '../http/responses/workout-entry.response';
import { WorkoutCursor } from '../types/workout-cursor.type';
import { WorkoutPage } from '../types/workout-page.type';

@CustomRepository(WorkoutEntryEntity)
export class WorkoutEntryRepository extends BaseRepository<WorkoutEntryEntity> {
  async logEntries(
    manager: EntityManager,
    userId: string,
    entries: WorkoutEntryDto[]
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
      INSERT INTO workout_entries (id, user_id, date, exercise_name, muscle_group)
      SELECT id, $2, date, "exerciseName", "muscleGroup"
      FROM jsonb_to_recordset($1::jsonb) AS entry(
        id uuid, date timestamptz, "exerciseName" text, "muscleGroup" text
      )
    `,
      [JSON.stringify(batch), userId]
    );

    await manager.query(
      `
      INSERT INTO workout_sets (id, entry_id, position, reps, weight, unit, weight_kg)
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
    filters: HistoryDto,
    cursor?: WorkoutCursor
  ): Promise<WorkoutPage> {
    const { from, to, exerciseName, muscleGroup, limit, unit } = filters;
    const parameters: (string | number)[] = [userId, limit + 1];
    const bind = (value: string): string => `$${parameters.push(value)}`;
    const conditions = ['user_id = $1'];
    if (from !== undefined)
      conditions.push(`date >= ${bind(from)}::timestamptz`);
    if (to !== undefined) conditions.push(`date < ${bind(to)}::timestamptz`);
    if (exerciseName !== undefined) {
      const literal = exerciseName.replace(/[\\%_]/g, '\\$&');
      conditions.push(
        `lower(exercise_name) LIKE lower(${bind(`%${literal}%`)})`
      );
    }
    if (muscleGroup !== undefined) {
      conditions.push(`lower(muscle_group) = lower(${bind(muscleGroup)})`);
    }
    if (cursor) {
      conditions.push(
        `(date, id) < (${bind(cursor.date)}::timestamptz, ${bind(cursor.id)}::uuid)`
      );
    }
    const rows = await this.manager.query<Pick<WorkoutEntryEntity, 'id'>[]>(
      `
      SELECT id FROM workout_entries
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
      SELECT entry.id, user_id AS "userId",
        to_char(date AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS date,
        exercise_name AS "exerciseName", muscle_group AS "muscleGroup", measurements.sets
      FROM unnest($1::uuid[]) WITH ORDINALITY AS page(id, ordinal)
      JOIN workout_entries AS entry ON entry.id = page.id
      CROSS JOIN LATERAL (
        SELECT jsonb_agg(jsonb_build_object(
          'reps', reps,
          'weight', CASE
            WHEN $2::text IS NULL OR $2 = unit THEN weight
            WHEN $2 = 'kg' THEN round(weight_kg, 6)
            ELSE round(round(weight_kg, 30) / $3::numeric, 6)
          END,
          'unit', coalesce($2, unit),
          'weightKg', weight_kg
        ) ORDER BY position) AS sets
        FROM workout_sets WHERE entry_id = entry.id
      ) AS measurements
      ORDER BY page.ordinal
    `,
      [ids, unit ?? null, POUNDS_TO_KG]
    );
  }
}
