import {
  Controller,
  Get,
  INestApplication,
  Query,
  ValidationPipe
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { IsOptional, IsString } from 'class-validator';
import { Server } from 'node:http';
import request from 'supertest';
import {
  DEFAULT_CURSOR_LIMIT,
  MAX_CURSOR_LIMIT
} from '~/core/constants/app.constant';
import {
  AllowCursorPagination,
  CursorPagination,
  type CursorPaginationParams
} from '~/core/decorators/cursor-pagination.decorator';

const customNames = {
  after: 'olderThan',
  before: 'newerThan',
  limit: 'pageSize'
};
const after = '01943ea5-07a0-7000-8000-000000000001';
const before = '01943ea5-07a0-7000-8000-000000000002';

@AllowCursorPagination(customNames)
class RecordQuery {
  @IsOptional()
  @IsString()
  name?: string;
}

@AllowCursorPagination()
class StandardRecordQuery {}

@Controller()
class PaginationController {
  @Get('records')
  list(
    @Query() _query: StandardRecordQuery,
    @CursorPagination() pagination: CursorPaginationParams
  ): CursorPaginationParams {
    return pagination;
  }

  @Get('custom')
  listCustom(
    @Query() _query: RecordQuery,
    @CursorPagination(customNames) pagination: CursorPaginationParams
  ): CursorPaginationParams {
    return pagination;
  }
}

describe('CursorPagination', () => {
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PaginationController]
    }).compile();
    app = module.createNestApplication<INestApplication<Server>>();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true
      })
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('uses the default limit without cursor query parameters', async () => {
    await request(app.getHttpServer())
      .get('/records')
      .expect(200, { limit: DEFAULT_CURSOR_LIMIT });
  });

  it('trims a forward cursor and caps an oversized limit', async () => {
    await request(app.getHttpServer())
      .get('/records')
      .query({ after: ` ${after} `, limit: ` ${MAX_CURSOR_LIMIT + 1} ` })
      .expect(200, { after, limit: MAX_CURSOR_LIMIT });
  });

  it('accepts a backward cursor and the minimum limit', async () => {
    await request(app.getHttpServer())
      .get('/records')
      .query({ before, limit: '1' })
      .expect(200, { before, limit: 1 });
  });

  it('uses custom query names and allows them alongside DTO properties', async () => {
    await request(app.getHttpServer())
      .get('/custom')
      .query({ olderThan: after, pageSize: '4', name: 'Bench Press' })
      .expect(200, { after, limit: 4 });

    await request(app.getHttpServer())
      .get('/custom')
      .query({ newerThan: before })
      .expect(200, { before, limit: DEFAULT_CURSOR_LIMIT });
  });

  it.each([
    ['0'],
    ['-1'],
    ['2.5'],
    ['1e3'],
    ['9007199254740992'],
    [' '],
    [['1', '2']]
  ])('rejects invalid limits %j', async (limit) => {
    await request(app.getHttpServer())
      .get('/records')
      .query({ limit })
      .expect(400, {
        statusCode: 400,
        error: 'Bad Request',
        message: 'invalid_pagination_limit'
      });
  });

  it.each([['invalid'], [' '], [[after, before]]])(
    'rejects invalid cursors %j',
    async (cursor) => {
      await request(app.getHttpServer())
        .get('/records')
        .query({ after: cursor })
        .expect(400, {
          statusCode: 400,
          error: 'Bad Request',
          message: 'invalid_cursor'
        });
    }
  );

  it('rejects using forward and backward cursors together', async () => {
    await request(app.getHttpServer())
      .get('/records')
      .query({ after, before })
      .expect(400, {
        statusCode: 400,
        error: 'Bad Request',
        message: 'pagination_cursors_are_mutually_exclusive'
      });
  });

  it('leaves unrelated query parameters subject to the DTO allowlist', async () => {
    await request(app.getHttpServer())
      .get('/custom')
      .query({ limit: '4' })
      .expect(400, {
        statusCode: 400,
        error: 'Bad Request',
        message: ['property limit should not exist']
      });
  });

  it('documents the custom parameter names, limit bounds, and UUID cursors', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build()
    );
    expect(document.paths['/custom'].get?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'pageSize',
          in: 'query',
          required: false,
          schema: {
            type: 'integer',
            minimum: 1,
            maximum: MAX_CURSOR_LIMIT,
            default: DEFAULT_CURSOR_LIMIT
          }
        }),
        expect.objectContaining({
          name: 'olderThan',
          in: 'query',
          required: false,
          schema: { type: 'string', format: 'uuid' }
        }),
        expect.objectContaining({
          name: 'newerThan',
          in: 'query',
          required: false,
          schema: { type: 'string', format: 'uuid' }
        })
      ])
    );
  });
});
