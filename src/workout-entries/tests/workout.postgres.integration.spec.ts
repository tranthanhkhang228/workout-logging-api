import { Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { cpus, totalmem } from 'node:os';
import { Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { Bootstrap } from '~/core/bootstraps/bootstrap';
import { AppModule } from '~/app.module';
import { getDatabaseConfig } from '~/config/database.config';
import { trimDataConfig } from '~/config/trim-data.config';
import { validateConfig } from '~/config/validate.config';
import { requestLoggingMiddleware } from '~/core/middleware/request-logging.middleware';
import {
  MAX_BATCH_SIZE,
  MAX_SET_COUNT
} from '~/workout-entries/constants/workout.constant';
import { WorkoutBatchResponse } from '~/workout-entries/http/responses/workout-batch.response';
import { WorkoutHistoryResponse } from '~/workout-entries/http/responses/workout-history.response';

const workoutSetInsertSizes = (queries: string[]): number[] =>
  queries
    .filter((sql) => /^\s*INSERT INTO (?:"[^"]+"\.)?"WorkoutSet"/.test(sql))
    .map((sql) => (sql.match(/\),\s*\(/g)?.length ?? 0) + 1);

const describePostgres =
  process.env.WORKOUT_POSTGRES_TEST === '1' ? describe : describe.skip;
const logDate = '12/02/2026';
const day = Date.parse('2026-12-01T17:00:00Z') / 1000;
const bench = {
  exerciseName: 'Bench 100%_ Press',
  muscleGroup: 'Chest',
  sets: [
    { reps: 1, weight: 220, unit: 'lb' },
    { reps: 25, weight: 42, unit: 'kg' },
    { reps: 10, weight: 84, unit: 'kg' }
  ]
};

describePostgres('Workout API on PostgreSQL', () => {
  jest.setTimeout(60_000);

  let admin: DataSource;
  let database: DataSource;
  let app: NestExpressApplication;
  let server: Server;
  const schema = `workout_test_${randomUUID().replaceAll('-', '')}`;
  const userId = '01943ea5-07a0-7000-8000-000000000001';
  const url = `/api/v1/users/${userId}`;
  const entriesUrl = `${url}/workout-entries`;
  const recordsUrl = `${url}/personal-records`;
  const postWorkout = (path: string, timezone = 'Asia/Bangkok'): request.Test =>
    request(server).post(path).set('Timezone', timezone);

  beforeAll(async () => {
    new Bootstrap().initTimezone();
    const config = getDatabaseConfig();
    admin = await new DataSource({
      ...config,
      entities: [],
      migrations: []
    }).initialize();
    await admin.query(`CREATE SCHEMA "${schema}"`);
    database = await new DataSource({
      ...config,
      schema,
      extra: { options: `-c timezone=UTC -c search_path=${schema},public` }
    }).initialize();
    expect(await database.runMigrations()).toHaveLength(5);
    const runner = database.createQueryRunner();
    try {
      const hasUnitCheck = async (): Promise<boolean | undefined> =>
        (await runner.getTable('WorkoutSet'))?.checks.some(({ expression }) =>
          /\bunit\b/.test(expression ?? '')
        );
      expect(await hasUnitCheck()).toBe(false);
      await database.undoLastMigration();
      expect(await hasUnitCheck()).toBe(true);
      expect(await runner.hasTable('WorkoutRequest')).toBe(false);
      await database.undoLastMigration();
      expect(await runner.hasTable('WorkoutRequest')).toBe(true);
      await database.query(
        'INSERT INTO "WorkoutRequest" ("userId", "retryKey", "requestHash") VALUES ($1, $2, $3)',
        [userId, 'retired-key', 'hash']
      );
      expect(await database.runMigrations()).toHaveLength(2);
      expect(await runner.hasTable('WorkoutRequest')).toBe(false);
      await database.undoLastMigration();
      await database.undoLastMigration();
      expect(await database.query('SELECT * FROM "WorkoutRequest"')).toEqual(
        []
      );
      for (let index = 0; index < 3; index += 1)
        await database.undoLastMigration();
      expect(await database.runMigrations()).toHaveLength(5);
    } finally {
      await runner.release();
    }

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDataSourceToken())
      .useValue(database)
      .compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false
    });
    app.use(requestLoggingMiddleware);
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(trimDataConfig, validateConfig);
    await app.init();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    try {
      await app?.close();
      if (database?.isInitialized) await database.destroy();
    } finally {
      if (admin?.isInitialized) {
        await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
        await admin.destroy();
      }
    }
  });

  const invalidEntries = [
    { ...bench, date: logDate },
    { ...bench, exerciseName: '   ' },
    { ...bench, exerciseName: '\ud800' },
    { ...bench, muscleGroup: 'Chest\0' },
    { ...bench, sets: [{ reps: 1, weight: Number.MAX_VALUE, unit: 'kg' }] },
    { ...bench, sets: [] },
    { ...bench, sets: [{ reps: 1, weight: 0, unit: 'oz' }] },
    { ...bench, sets: [{ reps: 0, weight: 0, unit: 'kg' }] },
    { ...bench, sets: [{ reps: 1, weight: -1, unit: 'kg' }] },
    { ...bench, sets: [{ reps: 1, weight: 1, unit: 'kg', extra: true }] }
  ];
  const invalidBodies = [
    ...invalidEntries.map((entry) => ({ date: logDate, entries: [entry] })),
    ...[
      null,
      '',
      '2026-12-02',
      '2/29/2024',
      '02/29/2025',
      '04/31/2026',
      '01/01/0000',
      day
    ].map((date) => ({
      date,
      entries: [bench]
    })),
    { entries: [bench] },
    { date: logDate, entries: [bench, { ...bench, sets: [] }] },
    { date: logDate, entries: [JSON.stringify(bench)] },
    {
      date: logDate,
      entries: Array.from({ length: MAX_BATCH_SIZE + 1 }, () => bench)
    },
    { date: logDate, entries: [bench], extra: true },
    [bench],
    bench
  ];

  it.each(invalidBodies.map((payload) => ({ payload })))(
    'rejects malformed logging input %#',
    async ({ payload }) => {
      await postWorkout(entriesUrl).send(payload).expect(400);
    }
  );

  it.each(['Mars/Olympus', '+07:00', 'UTC, Asia/Bangkok', 'constructor'])(
    'rejects timezone header %s',
    async (timezone) => {
      await postWorkout(entriesUrl, timezone)
        .send({ date: logDate, entries: [bench] })
        .expect(400, {
          statusCode: 400,
          error: 'Bad Request',
          message: 'invalid_timezone_header'
        });
    }
  );

  it.each([
    ['02/29/2024', 'Asia/Bangkok', '2024-02-28T17:00:00Z'],
    ['03/10/2024', 'US/Eastern', '2024-03-10T05:00:00Z'],
    ['03/11/2024', 'America/New_York', '2024-03-11T04:00:00Z'],
    ['11/04/2018', 'America/Sao_Paulo', '2018-11-04T03:00:00Z'],
    ['11/01/2020', 'America/Havana', '2020-11-01T04:00:00Z'],
    ['01/01/1970', 'UTC', '1970-01-01T00:00:00Z'],
    ['12/31/2100', 'UTC', '2100-12-31T00:00:00Z']
  ])(
    'stores %s in %s as %s for every entry',
    async (date, timezone, instant) => {
      const path =
        '/api/v1/users/01943ea5-07a0-7000-8000-000000000006/workout-entries';
      const post = await postWorkout(path, timezone)
        .send({ date, entries: [bench, { ...bench, muscleGroup: null }] })
        .expect(201);
      const timestamp = Date.parse(instant) / 1000;
      expect(
        (post.body as WorkoutBatchResponse).entries.map((entry) => entry.date)
      ).toEqual([timestamp, timestamp]);
    }
  );

  it.each([
    ['12/30/2011', 'Pacific/Apia'],
    ['01/01/1970', 'Asia/Bangkok'],
    ['01/01/2101', 'UTC']
  ])(
    'rejects local date %s in %s if its instant is invalid',
    async (date, timezone) => {
      await postWorkout(entriesUrl, timezone)
        .send({ date, entries: [bench] })
        .expect(400);
    }
  );

  it('validates Unix date query bounds and accepts zero in a comparison', async () => {
    const user = '/api/v1/users/01943ea5-07a0-7000-8000-000000000008';
    const timeEntries = user + '/workout-entries';
    const timeRecords = user + '/personal-records';
    await postWorkout(timeEntries, 'UTC')
      .send({ date: '01/01/1970', entries: [bench] })
      .expect(201);
    await request(server)
      .get(timeEntries)
      .query({ from: 4133980800 })
      .expect(400);
    await request(server).get(timeEntries).query({ from: -1 }).expect(400);
    await request(server).get(timeEntries).query({ from: '0.5' }).expect(400);
    await request(server)
      .get(timeRecords)
      .query({ exerciseName: bench.exerciseName, to: day * 1000 })
      .expect(400);
    const records = await request(server)
      .get(timeRecords)
      .query({
        exerciseName: bench.exerciseName,
        compareFrom: 0,
        compareTo: 1
      })
      .expect(200);
    expect(records.body).toHaveProperty(
      ['comparison', 'heaviestSet', 'date'],
      0
    );
  });

  it('retains fractional-second precision in cursors for existing workouts', async () => {
    const path =
      '/api/v1/users/01943ea5-07a0-7000-8000-000000000007/workout-entries';
    const post = await postWorkout(path)
      .send({ date: logDate, entries: [bench, bench] })
      .expect(201);
    const [older, newer] = (post.body as WorkoutBatchResponse).entries;
    await database.query(
      'UPDATE "WorkoutEntry" SET date = date + CAST($2 AS interval) WHERE id = $1',
      [older.id, '500002 microseconds']
    );
    await database.query(
      'UPDATE "WorkoutEntry" SET date = date + CAST($2 AS interval) WHERE id = $1',
      [newer.id, '500000 microseconds']
    );
    const first = (
      await request(server).get(path).query({ limit: 1 }).expect(200)
    ).body as WorkoutHistoryResponse;
    expect(first.items[0]).toMatchObject({ id: older.id, date: day + 1 });
    const next = (
      await request(server)
        .get(path)
        .query({ limit: 1, after: first.nextCursor })
        .expect(200)
    ).body as WorkoutHistoryResponse;
    expect(next.items[0]).toMatchObject({ id: newer.id, date: day + 1 });
  });

  it('enforces the workout label length limit', async () => {
    const label = '🏋'.repeat(200);
    const oversized = label + 'X';
    const url = '/api/v1/users/01943ea5-07a0-7000-8000-000000000005';
    const entriesPath = url + '/workout-entries';
    const entry = { ...bench, exerciseName: label, muscleGroup: label };

    await postWorkout(entriesPath)
      .send({ date: logDate, entries: [entry] })
      .expect(201);
    await postWorkout(entriesPath)
      .send({ date: logDate, entries: [{ ...entry, exerciseName: oversized }] })
      .expect(400);
    await postWorkout(entriesPath)
      .send({ date: logDate, entries: [{ ...entry, muscleGroup: oversized }] })
      .expect(400);
    await request(server)
      .get(entriesPath)
      .query({ exerciseName: oversized })
      .expect(400);
    await request(server)
      .get(url + '/personal-records')
      .query({ exerciseName: oversized })
      .expect(400);
  });

  it('rejects only overlapping writes for the same user and converted date', async () => {
    const runner = database.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    const requestLog = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    try {
      await runner.query(
        `SELECT pg_advisory_xact_lock(
          hashtextextended('workout-date:' || $1::uuid::text || ':' || $2::bigint::text, 0)
        )`,
        [userId, day]
      );
      const conflict = await postWorkout(entriesUrl)
        .send({ date: logDate, entries: [bench] })
        .expect('X-Request-Id', /^[\da-f-]{36}$/i)
        .expect(409, {
          statusCode: 409,
          error: 'Conflict',
          message: 'someone_is_logging_on_this_date_please_try_later'
        });
      const success = await postWorkout(entriesUrl)
        .send({ date: '12/03/2026', entries: [bench] })
        .expect('X-Request-Id', /^[\da-f-]{36}$/i)
        .expect(201);
      expect(requestLog).toHaveBeenCalledTimes(2);
      expect(conflict.get('X-Request-Id')).not.toBe(
        success.get('X-Request-Id')
      );
      for (const [index, response] of [conflict, success].entries()) {
        const event: unknown = requestLog.mock.calls[index][0];
        expect(event).toMatchObject({
          event: 'request_completed',
          requestId: response.get('X-Request-Id'),
          method: 'POST',
          route: '/api/v1/users/:id/workout-entries',
          statusCode: response.status
        });
        expect(event).toHaveProperty('durationMs', expect.any(Number));
      }
      const otherUser =
        '/api/v1/users/01943ea5-07a0-7000-8000-000000000009/workout-entries';
      await postWorkout(otherUser)
        .send({ date: logDate, entries: [bench] })
        .expect(201);
      const history = await request(server)
        .get(entriesUrl)
        .query({ from: day, to: day + 1 })
        .expect(200);
      expect((history.body as WorkoutHistoryResponse).items).toEqual([]);
    } finally {
      requestLog.mockRestore();
      await runner.rollbackTransaction();
      await runner.release();
    }

    const first = (
      await postWorkout(entriesUrl)
        .send({ date: logDate, entries: [bench] })
        .expect(201)
    ).body as WorkoutBatchResponse;
    const second = (
      await postWorkout(entriesUrl)
        .send({ date: logDate, entries: [bench] })
        .expect(201)
    ).body as WorkoutBatchResponse;
    expect(second.entries[0].id).not.toBe(first.entries[0].id);
    expect(second.entries[0]).toMatchObject({
      userId,
      date: day,
      sets: [
        { reps: 1, weight: 220, unit: 'lb', weightKg: 99.7903214 },
        { reps: 25, weight: 42, unit: 'kg', weightKg: 42 },
        { reps: 10, weight: 84, unit: 'kg', weightKg: 84 }
      ]
    });
  });

  it.each([
    {
      count: 100,
      expectedBatches: [100],
      user: '01943ea5-07a0-7000-8000-000000000010'
    },
    {
      count: 201,
      expectedBatches: [100, 100, 1],
      user: '01943ea5-07a0-7000-8000-000000000011'
    }
  ])(
    'saves $count workout sets in batches and preserves input order',
    async ({ count, expectedBatches, user }) => {
      const sets = Array.from({ length: count }, (_, index) => ({
        reps: (index % 20) + 1,
        weight: index + 0.123456789012345,
        unit: 'lb'
      }));
      const entries = Array.from(
        { length: Math.ceil(count / MAX_SET_COUNT) },
        (_, index) => ({
          exerciseName: `Batch exercise ${index + 1}`,
          sets: sets.slice(index * MAX_SET_COUNT, (index + 1) * MAX_SET_COUNT)
        })
      );
      const log = jest.spyOn(database.logger, 'logQuery');
      try {
        const post = await postWorkout(`/api/v1/users/${user}/workout-entries`)
          .send({ date: logDate, entries })
          .expect(201);
        expect(
          workoutSetInsertSizes(log.mock.calls.map(([sql]) => sql))
        ).toEqual(expectedBatches);
        const response = post.body as WorkoutBatchResponse;
        expect(
          response.entries.map(({ exerciseName }) => exerciseName)
        ).toEqual(entries.map(({ exerciseName }) => exerciseName));
        expect(
          response.entries.map(({ sets }) =>
            sets.map(({ reps, weight, unit }) => ({ reps, weight, unit }))
          )
        ).toEqual(entries.map(({ sets }) => sets));

        const [weights] = await database.query<
          { count: number; exact: boolean }[]
        >(
          `SELECT count(*)::int AS count, bool_and(set."weightKg" = set.weight * 0.45359237) AS exact
        FROM "WorkoutSet" AS set JOIN "WorkoutEntry" AS entry ON entry.id = set."entryId"
        WHERE entry."userId" = $1`,
          [user]
        );
        expect(weights).toEqual({ count, exact: true });
      } finally {
        log.mockRestore();
      }
    }
  );

  it('rolls back earlier saves when the second set batch fails and releases its date lock', async () => {
    await database.query(
      'ALTER TABLE "WorkoutSet" ADD CONSTRAINT test_weight_check CHECK (weight <> 999)'
    );
    const batch = [
      ...Array.from({ length: Math.ceil(100 / MAX_SET_COUNT) }, (_, index) => ({
        ...bench,
        sets: Array.from(
          { length: Math.min(MAX_SET_COUNT, 100 - index * MAX_SET_COUNT) },
          () => bench.sets[0]
        )
      })),
      { ...bench, sets: [{ reps: 1, weight: 999, unit: 'kg' }] }
    ];
    const post = (): request.Test =>
      postWorkout(
        '/api/v1/users/01943ea5-07a0-7000-8000-000000000002/workout-entries'
      );
    const log = jest.spyOn(database.logger, 'logQuery');
    try {
      await post().send({ date: logDate, entries: batch }).expect(500);
      expect(workoutSetInsertSizes(log.mock.calls.map(([sql]) => sql))).toEqual(
        [100, 1]
      );
      await request(server)
        .get(
          '/api/v1/users/01943ea5-07a0-7000-8000-000000000002/workout-entries'
        )
        .expect(200, {
          items: [],
          nextCursor: null,
          message: 'no_workout_entries_found'
        });
    } finally {
      log.mockRestore();
      await database.query(
        'ALTER TABLE "WorkoutSet" DROP CONSTRAINT test_weight_check'
      );
    }
    const response = await post()
      .send({ date: logDate, entries: batch })
      .expect(201);
    expect(
      (response.body as WorkoutBatchResponse).entries.flatMap(
        ({ sets }) => sets
      )
    ).toHaveLength(101);
  });

  it('pages toward newer workouts by workout date even when a workout was logged late', async () => {
    const path =
      '/api/v1/users/01943ea5-07a0-7000-8000-000000000012/workout-entries';
    const send = async (date: string): Promise<string> => {
      const response = await postWorkout(path)
        .send({ date, entries: [bench] })
        .expect(201);
      return (response.body as WorkoutBatchResponse).entries[0].id;
    };

    const latest = await send('12/04/2026');
    const third = await send('12/03/2026');
    const second = await send('12/02/2026');
    const oldest = await send('12/01/2026');
    const first = (
      await request(server).get(path).query({ limit: 2 }).expect(200)
    ).body as WorkoutHistoryResponse;
    expect(first.items.map(({ id }) => id)).toEqual([latest, third]);
    expect(first.nextCursor).toBe(third);
    const older = (
      await request(server)
        .get(path)
        .query({ after: third, limit: 2 })
        .expect(200)
    ).body as WorkoutHistoryResponse;
    expect(older.items.map(({ id }) => id)).toEqual([second, oldest]);
    expect(older.nextCursor).toBeNull();

    const newer = await request(server)
      .get(path)
      .query({ before: oldest, limit: 2 })
      .expect(200);

    expect(newer.body).toHaveProperty('nextCursor', third);
    expect(newer.body).toHaveProperty(['items', 0, 'id'], third);
    expect(newer.body).toHaveProperty(['items', 1, 'id'], second);

    const newest = await request(server)
      .get(path)
      .query({ before: third, limit: 2 })
      .expect(200);
    expect(newest.body).toHaveProperty('nextCursor', null);
    expect(newest.body).toHaveProperty(['items', 0, 'id'], latest);
  });

  it('filters and pages by date and ID while preserving stored weights', async () => {
    const historyEntriesUrl =
      '/api/v1/users/01943ea5-07a0-7000-8000-000000000003/workout-entries';
    const earlierDate = Date.parse('2026-11-30T17:00:00Z') / 1000;
    const nearMatch = { ...bench, exerciseName: 'Bench 100xy Press' };
    const otherGroup = { ...bench, muscleGroup: 'Arms' };
    await postWorkout(historyEntriesUrl)
      .send({ date: logDate, entries: [bench, bench, nearMatch, otherGroup] })
      .expect(201);
    await postWorkout(historyEntriesUrl)
      .send({ date: '12/01/2026', entries: [bench] })
      .expect(201);
    const filters = {
      exerciseName: '100%_',
      muscleGroup: 'chest',
      from: day,
      limit: '1'
    };
    const first = (
      await request(server).get(historyEntriesUrl).query(filters).expect(200)
    ).body as WorkoutHistoryResponse;
    expect(first.items[0].sets).toEqual([
      { reps: 1, weight: 220, unit: 'lb', weightKg: 99.7903214 },
      { reps: 25, weight: 42, unit: 'kg', weightKg: 42 },
      { reps: 10, weight: 84, unit: 'kg', weightKg: 84 }
    ]);
    expect(first.nextCursor).toBe(first.items[0].id);
    const empty = {
      items: [],
      nextCursor: null,
      message: 'no_workout_entries_found'
    };
    await request(server)
      .get(entriesUrl)
      .query({ ...filters, after: first.nextCursor })
      .expect(200, empty);
    await request(server)
      .get(historyEntriesUrl)
      .query({ ...filters, before: randomUUID() })
      .expect(200, empty);
    await request(server)
      .get(historyEntriesUrl)
      .query({
        ...filters,
        before: first.nextCursor,
        to: day + 1,
        from: day + 1
      })
      .expect(400);
    await request(server)
      .get(historyEntriesUrl)
      .query({ ...filters, after: first.nextCursor, before: first.nextCursor })
      .expect(400);

    const second = (
      await request(server)
        .get(historyEntriesUrl)
        .query({
          ...filters,
          after: first.nextCursor
        })
        .expect(200)
    ).body as WorkoutHistoryResponse;
    expect(second.items[0].id).not.toEqual(first.items[0].id);
    expect(second.nextCursor).toBeNull();
    await request(server)
      .get(historyEntriesUrl)
      .query({ ...filters, muscleGroup: 'arms', after: first.nextCursor })
      .expect(200, empty);
    await request(server)
      .get(historyEntriesUrl)
      .query({ after: 'bad_token' })
      .expect(400);
    await request(server)
      .get(historyEntriesUrl)
      .query({ from: day, to: day })
      .expect(400);
    const before = (
      await request(server)
        .get(historyEntriesUrl)
        .query({
          ...filters,
          from: earlierDate,
          to: day
        })
        .expect(200)
    ).body as WorkoutHistoryResponse;
    expect(before.items).toHaveLength(1);
    expect(before.items[0].sets).toEqual(first.items[0].sets);
  });

  it('logs stone sets and returns mixed-unit records in stone', async () => {
    const exerciseName = 'Stone Deadlift';
    const sets = [
      { reps: 10, weight: 2, unit: 'st' },
      { reps: 2, weight: 13, unit: 'kg' },
      { reps: 3, weight: 28, unit: 'lb' }
    ];
    const post = await postWorkout(entriesUrl)
      .send({ date: logDate, entries: [{ exerciseName, sets }] })
      .expect(201);
    const [entry] = (post.body as WorkoutBatchResponse).entries;
    expect(entry.sets).toEqual([
      { ...sets[0], weightKg: 12.70058636 },
      { ...sets[1], weightKg: 13 },
      { ...sets[2], weightKg: 12.70058636 }
    ]);

    await expect(database.undoLastMigration()).rejects.toMatchObject({
      driverError: { code: '23514' }
    });
    await request(server)
      .get(entriesUrl)
      .query({ exerciseName })
      .expect(200, {
        items: [entry],
        nextCursor: null,
        message: null
      });

    const pr = await request(server)
      .get(recordsUrl)
      .query({ exerciseName, unit: 'st' })
      .expect(200);
    expect(pr.body).toMatchObject({
      unit: 'st',
      primary: {
        heaviestSet: { value: 2.04715, weight: 2.04715, reps: 2 },
        highestVolumeSet: { value: 20, weight: 2, reps: 10 },
        bestEstimatedOneRepMax: { value: 2.666667, weight: 2, reps: 10 }
      }
    });
  });

  it('returns separate ranking winners and deterministic comparison dates', async () => {
    const name = 'Mixed Bench';
    const early = Date.parse('2026-11-01T17:00:00Z') / 1000;
    const send = async (date: string): Promise<WorkoutBatchResponse> =>
      (
        await postWorkout(entriesUrl)
          .send({ date, entries: [{ ...bench, exerciseName: name }] })
          .expect(201)
      ).body as WorkoutBatchResponse;
    const {
      entries: [primary]
    } = await send(logDate);
    await send('11/08/2026');
    const {
      entries: [comparison]
    } = await send('11/02/2026');
    const filter = {
      exerciseName: 'mIxEd bEnCh',
      from: 1796083200,
      compareFrom: 1793491200,
      compareTo: 1796083200
    };
    const record = (
      entryId: string,
      date: number
    ): Record<string, unknown> => ({
      heaviestSet: {
        value: 99.790321,
        weight: 99.790321,
        reps: 1,
        date,
        entryId
      },
      highestVolumeSet: { value: 1050, weight: 42, reps: 25, date, entryId },
      bestEstimatedOneRepMax: {
        value: 112,
        weight: 84,
        reps: 10,
        date,
        entryId
      },
      message: null
    });
    await request(server)
      .get(recordsUrl)
      .query(filter)
      .expect(200, {
        unit: 'kg',
        primary: {
          from: 1796083200,
          to: null,
          ...record(primary.id, day)
        },
        comparison: {
          from: 1793491200,
          to: 1796083200,
          ...record(comparison.id, early)
        }
      });
    const inPounds = await request(server)
      .get(recordsUrl)
      .query({ ...filter, unit: 'lb' })
      .expect(200);
    expect(inPounds.body).toHaveProperty('unit', 'lb');
    expect(inPounds.body).toHaveProperty(
      ['primary', 'heaviestSet', 'value'],
      220
    );
    expect(inPounds.body).toHaveProperty(
      ['primary', 'highestVolumeSet', 'value'],
      2314.853753
    );
    expect(inPounds.body).toHaveProperty(
      ['primary', 'bestEstimatedOneRepMax', 'value'],
      246.917734
    );
    await request(server)
      .get(recordsUrl)
      .query({ exerciseName: name, compareFrom: early })
      .expect(400);
    await request(server)
      .get(recordsUrl)
      .query({ exerciseName: 'Mixed' })
      .expect(200, {
        unit: 'kg',
        comparison: null,
        primary: {
          from: null,
          to: null,
          heaviestSet: null,
          highestVolumeSet: null,
          bestEstimatedOneRepMax: null,
          message: 'no_personal_records_found'
        }
      });
  });

  it('ranks zero weights and breaks exact set ties by entry ID and position', async () => {
    const exerciseName = 'Unloaded Squat';
    const response = await postWorkout(entriesUrl)
      .send({
        date: logDate,
        entries: [
          {
            exerciseName,
            sets: [
              { reps: 6, weight: 0, unit: 'st' },
              { reps: 12, weight: 0, unit: 'kg' }
            ]
          },
          { exerciseName, sets: [{ reps: 15, weight: 0, unit: 'lb' }] }
        ]
      })
      .expect(201);
    const [first] = (response.body as WorkoutBatchResponse).entries;
    const winner = {
      value: 0,
      weight: 0,
      reps: 6,
      date: day,
      entryId: first.id
    };

    const records = await request(server)
      .get(recordsUrl)
      .query({ exerciseName, from: day, to: day + 1, unit: 'st' })
      .expect(200);
    expect(records.body).toMatchObject({
      unit: 'st',
      primary: {
        heaviestSet: winner,
        highestVolumeSet: winner,
        bestEstimatedOneRepMax: winner
      }
    });
  });

  const benchmark =
    process.env.WORKOUT_POSTGRES_BENCHMARK === '1' ? it : it.skip;
  benchmark(
    'uses bounded query plans with 50,000 entries and 150,000 sets',
    async () => {
      const benchmarkUserId = '01943ea5-07a0-7000-8000-000000000004';
      await database.query(`
      INSERT INTO "WorkoutEntry" ("userId", date, "exerciseName", "muscleGroup")
      SELECT '${benchmarkUserId}', '2026-01-01T00:00:00Z'::timestamptz + i * interval '1 minute',
        CASE WHEN i % 200 = 0 THEN 'Rare Bench' WHEN i % 10 = 0 THEN 'Squat' ELSE 'Row' END,
        'Back'
      FROM generate_series(1, 50000) AS i;
      INSERT INTO "WorkoutSet" ("entryId", position, reps, unit, weight, "weightKg")
      SELECT id, position, 10, 'kg', 65 + position, 65 + position
      FROM "WorkoutEntry" CROSS JOIN generate_series(0, 2) AS position
      WHERE "userId" = '${benchmarkUserId}';
      ANALYZE "WorkoutEntry";
      ANALYZE "WorkoutSet";
    `);

      const log = jest.spyOn(database.logger, 'logQuery');
      const explain = async (label: string, sql: RegExp): Promise<string> => {
        const match = log.mock.calls.find(([query]) => sql.test(query));
        if (!match) throw new Error(`Missing statement for ${label}`);
        const [query, parameters] = match;
        const plan = await database.query<{ 'QUERY PLAN': string }[]>(
          `EXPLAIN (ANALYZE, BUFFERS) ${query}`,
          parameters
        );
        const report = plan.map((line) => line['QUERY PLAN']).join('\n');
        console.info(`${label}\n${report}`);
        return report;
      };
      const historyUrl = `/api/v1/users/${benchmarkUserId}/workout-entries`;
      try {
        console.info(
          `PostgreSQL fixture host: ${cpus()[0].model}; ${cpus().length} logical CPUs; ${Math.round(totalmem() / 2 ** 30)} GiB RAM`
        );
        const page = (
          await request(server)
            .get(historyUrl)
            .query({ to: 1767312000 })
            .expect(200)
        ).body as WorkoutHistoryResponse;
        expect(page.items).toHaveLength(10);
        log.mockClear();
        await request(server)
          .get(historyUrl)
          .query({ to: 1767312000, after: page.nextCursor })
          .expect(200);
        expect(
          await explain(
            'Late history page',
            /ORDER BY "entry"\."date" (?:ASC|DESC), "entry"\."id"/
          )
        ).toContain('IDX_WorkoutEntry_userId_date_id');
        const hydration = await explain(
          'Hydrate returned page',
          /LEFT JOIN (?:"[^"]+"\.)?"WorkoutSet"/
        );
        expect(hydration).toMatch(/actual .*rows=30/);
        const setIndexScan = hydration
          .split('\n')
          .find((line) => line.includes('UQ_WorkoutSet_entryId_position'));
        expect(setIndexScan).toMatch(/\bloops=10\b/);

        const capped = (
          await request(server)
            .get(historyUrl)
            .query({ limit: 1001 })
            .expect(200)
        ).body as WorkoutHistoryResponse;
        expect(capped.items).toHaveLength(1000);

        log.mockClear();
        await request(server)
          .get(historyUrl)
          .query({ exerciseName: 'are ben', limit: 50 })
          .expect(200);
        expect(
          await explain(
            'Substring history',
            /ORDER BY "entry"\."date" (?:ASC|DESC), "entry"\."id"/
          )
        ).toContain('IDX_WorkoutEntry_exercise_trigram');

        log.mockClear();
        await request(server)
          .get(`/api/v1/users/${benchmarkUserId}/personal-records`)
          .query({
            exerciseName: 'Rare Bench',
            from: 1769904000,
            to: 1772323200,
            compareFrom: 1767225600,
            compareTo: 1769904000
          })
          .expect(200);
        expect(await explain('Two-period PRs', /WITH winners AS/)).toContain(
          'IDX_WorkoutEntry_exercise_lookup'
        );

        log.mockClear();
        await request(server)
          .get(`/api/v1/users/${benchmarkUserId}/personal-records`)
          .query({
            exerciseName: 'Row',
            from: 1769904000,
            to: 1772323200,
            compareFrom: 1767225600,
            compareTo: 1769904000
          })
          .expect(200);
        expect(
          await explain(
            'Two-period PRs for 45,000 matching entries',
            /WITH winners AS/
          )
        ).toContain('top-N heapsort');
      } finally {
        log.mockRestore();
      }
    }
  );
});
