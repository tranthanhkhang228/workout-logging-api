import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { cpus, totalmem } from 'node:os';
import { Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '~/app.module';
import { getDatabaseConfig } from '~/config/database.config';
import { trimDataConfig } from '~/config/trim-data.config';
import { validateConfig } from '~/config/validate.config';
import { WorkoutBatchResponse } from '~/workout-entries/http/responses/workout-batch.response';
import { WorkoutHistoryResponse } from '~/workout-entries/http/responses/workout-history.response';

const describePostgres =
  process.env.WORKOUT_POSTGRES_TEST === '1' ? describe : describe.skip;
const day = '2026-12-02T02:30:00.123Z';
const bench = {
  date: '2026-12-02T09:30:00.123+07:00',
  exerciseName: 'Bench 100%_ Press',
  muscleGroup: 'Chest',
  sets: [
    { reps: 1, weight: 220, unit: 'lb' },
    { reps: 25, weight: 42, unit: 'kg' },
    { reps: 10, weight: 84, unit: 'kg' }
  ]
};

describePostgres('Workout logging on PostgreSQL', () => {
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

  beforeAll(async () => {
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
    expect(await database.runMigrations()).toHaveLength(3);
    for (let index = 0; index < 3; index += 1)
      await database.undoLastMigration();
    expect(await database.runMigrations()).toHaveLength(3);

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDataSourceToken())
      .useValue(database)
      .compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false
    });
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
    { ...bench, date: null },
    { ...bench, muscleGroup: null },
    { ...bench, date: '2026-12-02T09:30:00' },
    { ...bench, date: '2026-02-30T09:30:00Z' },
    { ...bench, date: '2026-12-02T09:30:00+2460' },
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
    ...invalidEntries.map((entry) => ({ entries: [entry] })),
    { entries: [bench, { ...bench, sets: [] }] },
    { entries: [JSON.stringify(bench)] },
    { entries: Array.from({ length: 101 }, () => bench) },
    { entries: [bench], extra: true },
    [bench],
    bench
  ];

  it.each(invalidBodies.map((payload) => ({ payload })))(
    'rejects malformed logging input %#',
    async ({ payload }) => {
      await request(server).post(entriesUrl).send(payload).expect(400);
    }
  );

  it('enforces the workout label and retry key length limits', async () => {
    const label = '🏋'.repeat(200);
    const oversized = label + 'X';
    const url = '/api/v1/users/01943ea5-07a0-7000-8000-000000000005';
    const entriesPath = url + '/workout-entries';
    const entry = { ...bench, exerciseName: label, muscleGroup: label };

    await request(server)
      .post(entriesPath)
      .set('Idempotency-Key', 'x'.repeat(100))
      .send({ entries: [entry] })
      .expect(201);
    await request(server)
      .post(entriesPath)
      .send({ entries: [{ ...entry, exerciseName: oversized }] })
      .expect(400);
    await request(server)
      .post(entriesPath)
      .send({ entries: [{ ...entry, muscleGroup: oversized }] })
      .expect(400);
    await request(server)
      .post(entriesPath)
      .set('Idempotency-Key', 'x'.repeat(101))
      .send({ entries: [entry] })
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

  it('handles simultaneous retries and independent same-timestamp writes', async () => {
    const post = (): request.Test =>
      request(server).post(entriesUrl).set('Idempotency-Key', 'log-1');
    const [first, second, independent] = await Promise.all([
      post()
        .send({ entries: [bench] })
        .expect(201),
      post()
        .send({ entries: [{ ...bench, date: day }] })
        .expect(201),
      request(server)
        .post(entriesUrl)
        .send({ entries: [bench] })
        .expect(201)
    ]);
    expect(first.body).toEqual(second.body);
    expect(independent.body).not.toEqual(first.body);
    await post()
      .send({ entries: [{ ...bench, exerciseName: 'Deadlift' }] })
      .expect(409);
    const result = await request(server).get(entriesUrl).expect(200);
    const body = result.body as WorkoutHistoryResponse;
    expect(body.entries).toHaveLength(2);
    expect(body.entries[0]).toMatchObject({
      userId,
      date: day,
      sets: [
        { reps: 1, weight: 220, unit: 'lb', weightKg: 99.7903214 },
        { reps: 25, weight: 42, unit: 'kg', weightKg: 42 },
        { reps: 10, weight: 84, unit: 'kg', weightKg: 84 }
      ]
    });
  });

  it('rolls back a failed batch and its retry claim', async () => {
    await database.query(
      'ALTER TABLE "WorkoutSet" ADD CONSTRAINT test_weight_check CHECK (weight <> 999)'
    );
    const batch = [
      bench,
      { ...bench, sets: [{ reps: 1, weight: 999, unit: 'kg' }] }
    ];
    const post = (): request.Test =>
      request(server)
        .post(
          '/api/v1/users/01943ea5-07a0-7000-8000-000000000002/workout-entries'
        )
        .set('Idempotency-Key', 'atomic');
    try {
      await post().send({ entries: batch }).expect(500);
      await request(server)
        .get(
          '/api/v1/users/01943ea5-07a0-7000-8000-000000000002/workout-entries'
        )
        .expect(200, {
          entries: [],
          nextCursor: null,
          message: 'no_workout_entries_found'
        });
    } finally {
      await database.query(
        'ALTER TABLE "WorkoutSet" DROP CONSTRAINT test_weight_check'
      );
    }
    const response = await post().send({ entries: batch }).expect(201);
    expect((response.body as WorkoutBatchResponse).entries).toHaveLength(2);
  });

  it('filters, converts and pages by date and ID across identical timestamps', async () => {
    const historyEntriesUrl =
      '/api/v1/users/01943ea5-07a0-7000-8000-000000000003/workout-entries';
    const earlier = { ...bench, date: '2026-12-01T14:20:00Z' };
    const nearMatch = { ...bench, exerciseName: 'Bench 100xy Press' };
    const otherGroup = { ...bench, muscleGroup: 'Arms' };
    await request(server)
      .post(historyEntriesUrl)
      .send({ entries: [bench, bench, earlier, nearMatch, otherGroup] })
      .expect(201);
    const filters = {
      exerciseName: '100%_',
      muscleGroup: 'chest',
      from: day,
      limit: '1',
      unit: 'kg'
    };
    const first = (
      await request(server).get(historyEntriesUrl).query(filters).expect(200)
    ).body as WorkoutHistoryResponse;
    expect(first.entries[0].sets[0]).toMatchObject({
      weight: 99.790321,
      unit: 'kg',
      weightKg: 99.7903214
    });
    expect(first.nextCursor).toEqual(expect.any(String));
    const invalidDate = Buffer.from(
      Buffer.from(first.nextCursor ?? '', 'base64url')
        .toString()
        .replace(day, '0000-01-01T00:00:00.000Z')
    ).toString('base64url');
    await request(server)
      .get(historyEntriesUrl)
      .query({ ...filters, cursor: invalidDate })
      .expect(400);
    await request(server)
      .get(entriesUrl)
      .query({ ...filters, cursor: first.nextCursor })
      .expect(400);

    const second = (
      await request(server)
        .get(historyEntriesUrl)
        .query({
          ...filters,
          cursor: first.nextCursor
        })
        .expect(200)
    ).body as WorkoutHistoryResponse;
    expect(second.entries[0].id).not.toEqual(first.entries[0].id);
    expect(second.nextCursor).toBeNull();
    await request(server)
      .get(historyEntriesUrl)
      .query({ ...filters, muscleGroup: 'arms', cursor: first.nextCursor })
      .expect(400);
    await request(server)
      .get(historyEntriesUrl)
      .query({ cursor: 'bad_token' })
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
          from: earlier.date,
          to: day,
          unit: 'lb'
        })
        .expect(200)
    ).body as WorkoutHistoryResponse;
    expect(before.entries).toHaveLength(1);
    expect(before.entries[0].sets[1]).toMatchObject({
      weight: 92.59415,
      unit: 'lb'
    });
  });

  it('returns separate ranking winners and deterministic comparison dates', async () => {
    const name = 'Mixed Bench';
    const early = '2026-11-02T02:30:00.123Z';
    const later = '2026-11-08T02:30:00.123Z';
    const post = await request(server)
      .post(entriesUrl)
      .send({
        entries: [
          { ...bench, exerciseName: name },
          { ...bench, exerciseName: name, date: later },
          { ...bench, exerciseName: name, date: early }
        ]
      })
      .expect(201);
    const [primary, , comparison] = (post.body as WorkoutBatchResponse).entries;
    const filter = {
      exerciseName: 'mIxEd bEnCh',
      from: '2026-12-01T00:00:00Z',
      compareFrom: '2026-11-01T00:00:00Z',
      compareTo: '2026-12-01T00:00:00Z'
    };
    const record = (
      entryId: string,
      date: string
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
          from: '2026-12-01T00:00:00.000Z',
          to: null,
          ...record(primary.id, day)
        },
        comparison: {
          from: '2026-11-01T00:00:00.000Z',
          to: '2026-12-01T00:00:00.000Z',
          ...record(comparison.id, early)
        }
      });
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
            .query({ to: '2026-01-02T00:00:00Z' })
            .expect(200)
        ).body as WorkoutHistoryResponse;
        log.mockClear();
        await request(server)
          .get(historyUrl)
          .query({ to: '2026-01-02T00:00:00Z', cursor: page.nextCursor })
          .expect(200);
        expect(
          await explain('Late history page', /SELECT id FROM "WorkoutEntry"/)
        ).toContain('IDX_WorkoutEntry_userId_date_id');
        expect(
          await explain('Hydrate returned page', /WITH ORDINALITY AS page/)
        ).toMatch(/actual .*rows=50/);

        log.mockClear();
        await request(server)
          .get(historyUrl)
          .query({ exerciseName: 'are ben' })
          .expect(200);
        expect(
          await explain('Substring history', /SELECT id FROM "WorkoutEntry"/)
        ).toContain('IDX_WorkoutEntry_exercise_trigram');

        log.mockClear();
        await request(server)
          .get(`/api/v1/users/${benchmarkUserId}/personal-records`)
          .query({
            exerciseName: 'Rare Bench',
            from: '2026-02-01T00:00:00Z',
            to: '2026-03-01T00:00:00Z',
            compareFrom: '2026-01-01T00:00:00Z',
            compareTo: '2026-02-01T00:00:00Z'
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
            from: '2026-02-01T00:00:00Z',
            to: '2026-03-01T00:00:00Z',
            compareFrom: '2026-01-01T00:00:00Z',
            compareTo: '2026-02-01T00:00:00Z'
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
