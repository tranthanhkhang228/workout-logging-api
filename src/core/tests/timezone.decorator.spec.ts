import { Controller, Get, INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Server } from 'node:http';
import request from 'supertest';
import { Timezone } from '~/core/decorators/timezone.decorator';

@Controller()
class TimezoneController {
  @Get()
  getTimezone(@Timezone() timezone: string): { timezone: string } {
    return { timezone };
  }
}

describe('Timezone', () => {
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [TimezoneController]
    }).compile();
    app = module.createNestApplication<INestApplication<Server>>();
    await app.init();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each([
    [' Asia/Bangkok ', 'Asia/Bangkok'],
    ['US/Eastern', 'America/New_York']
  ])('extracts %s and resolves it to %s', async (header, timezone) => {
    await request(app.getHttpServer())
      .get('/')
      .set('Timezone', header)
      .expect(200, { timezone });
  });

  it.each([
    undefined,
    '',
    'Unknown/Timezone',
    'Asia/Bangkok, America/New_York'
  ])('rejects an unusable header %j', async (header) => {
    const response = request(app.getHttpServer()).get('/');
    if (header !== undefined) response.set('Timezone', header);
    await response.expect(400, {
      statusCode: 400,
      error: 'Bad Request',
      message: 'invalid_timezone_header'
    });
  });

  it('rejects a known timezone if the runtime has no support for it', async () => {
    jest.spyOn(Intl, 'DateTimeFormat').mockImplementationOnce(() => {
      throw new RangeError('Unsupported time zone');
    });

    await request(app.getHttpServer())
      .get('/')
      .set('Timezone', 'Asia/Bangkok')
      .expect(400, {
        statusCode: 400,
        error: 'Bad Request',
        message: 'invalid_timezone_header'
      });
  });

  it('surfaces an unexpected runtime error as an internal error', async () => {
    jest.spyOn(Intl, 'DateTimeFormat').mockImplementationOnce(() => {
      throw new Error('Unexpected runtime error');
    });
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    await request(app.getHttpServer())
      .get('/')
      .set('Timezone', 'Asia/Bangkok')
      .expect(500);
  });
});
