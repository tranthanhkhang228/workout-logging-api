import { EntityManager, SelectQueryBuilder } from 'typeorm';
import { CursorPaginationParams } from '~/core/decorators/cursor-pagination.decorator';
import { BaseRepository, CustomRepository } from '~/libs/typeorm-helper';
import { WorkoutEntryEntity } from '~/workout-entries/entities/workout-entry.entity';
import { HistoryQuery } from '~/workout-entries/http/dto/history.query';
import { WorkoutPage } from '~/workout-entries/types/workout-page.type';

@CustomRepository(WorkoutEntryEntity)
export class WorkoutEntryRepository extends BaseRepository<WorkoutEntryEntity> {
  async tryLockDate(
    manager: EntityManager,
    userId: string,
    date: number
  ): Promise<boolean> {
    const [result] = await manager.query<{ acquired: boolean }[]>(
      `SELECT pg_try_advisory_xact_lock(
        hashtextextended('workout-date:' || $1::uuid::text || ':' || $2::bigint::text, 0)
      ) AS acquired`,
      [userId, date]
    );
    return result.acquired;
  }

  async history(
    userId: string,
    filters: HistoryQuery,
    { after, before, limit }: CursorPaginationParams
  ): Promise<WorkoutPage> {
    const query = this.createHistoryQuery(userId, filters);
    const cursorId = after ?? before;
    const direction = before ? 'ASC' : 'DESC';

    if (cursorId) {
      // Keep PostgreSQL's timestamp precision when moving the cursor into the page query.
      const cursor = await query
        .clone()
        .select('CAST(entry.date AS text)', 'date')
        .andWhere('entry.id = :cursorId', { cursorId })
        .getRawOne<{ date: string }>();

      if (!cursor) return { items: [], nextCursor: null };

      const comparison = before ? '>' : '<';
      query.andWhere(
        `(entry.date, entry.id) ${comparison} (CAST(:cursorDate AS timestamptz), CAST(:cursorId AS uuid))`,
        { cursorDate: cursor.date, cursorId }
      );
    }

    const rows = await query
      .select('entry.id', 'id')
      .orderBy('entry.date', direction)
      .addOrderBy('entry.id', direction)
      .limit(limit + 1)
      .getRawMany<Pick<WorkoutEntryEntity, 'id'>>();
    const ids = rows.slice(0, limit).map(({ id }) => id);
    const nextCursor = rows.length > limit ? ids[limit - 1] : null;

    if (before) ids.reverse();

    return {
      items: await this.readEntries(this.manager, ids),
      nextCursor
    };
  }

  async readEntries(
    manager: EntityManager,
    ids: string[]
  ): Promise<WorkoutEntryEntity[]> {
    if (!ids.length) return [];

    return manager
      .getRepository(WorkoutEntryEntity)
      .createQueryBuilder('entry')
      .leftJoinAndSelect('entry.sets', 'measurement')
      .where('entry.id = ANY(:ids)', { ids })
      .orderBy('array_position(CAST(:ids AS uuid[]), entry.id)', 'ASC')
      .addOrderBy('measurement.position', 'ASC')
      .getMany();
  }

  private createHistoryQuery(
    userId: string,
    { from, to, exerciseName, muscleGroup }: HistoryQuery
  ): SelectQueryBuilder<WorkoutEntryEntity> {
    const query = this.createQueryBuilder('entry').where(
      'entry.userId = :userId',
      { userId }
    );

    if (from !== undefined) {
      query.andWhere('entry.date >= to_timestamp(:from)', { from });
    }

    if (to !== undefined) {
      query.andWhere('entry.date < to_timestamp(:to)', { to });
    }

    if (exerciseName !== undefined) {
      const literal = exerciseName.replace(/[\\%_]/g, '\\$&');
      query.andWhere('lower(entry.exerciseName) LIKE lower(:exerciseName)', {
        exerciseName: `%${literal}%`
      });
    }

    if (muscleGroup !== undefined) {
      query.andWhere('lower(entry.muscleGroup) = lower(:muscleGroup)', {
        muscleGroup
      });
    }

    return query;
  }
}
