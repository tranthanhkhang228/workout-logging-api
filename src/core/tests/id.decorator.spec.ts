import { Controller, Get, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Server } from 'node:http';
import request from 'supertest';
import { Id, ParamId } from '~/core/decorators/id.decorator';

@Controller()
class IdController {
  @Get('records/:id')
  getRecord(@Id() id: string): { id: string } {
    return { id };
  }

  @Get('users/:userId')
  getUser(@ParamId('userId', { version: '7' }) userId: string): {
    userId: string;
  } {
    return { userId };
  }
}

describe('ID route decorators', () => {
  let app: INestApplication<Server>;
  const versionSevenId = '01943ea5-07a0-7000-8000-000000000001';
  const versionFourId = '550e8400-e29b-41d4-a716-446655440000';

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [IdController]
    }).compile();
    app = module.createNestApplication<INestApplication<Server>>();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('reads the default id parameter and accepts a UUID', async () => {
    await request(app.getHttpServer())
      .get(`/records/${versionFourId}`)
      .expect(200, { id: versionFourId });
  });

  it('reads a custom parameter and accepts the requested UUID version', async () => {
    await request(app.getHttpServer())
      .get(`/users/${versionSevenId}`)
      .expect(200, { userId: versionSevenId });
  });

  it.each(['/records/invalid', `/users/${versionFourId}`])(
    'returns the API validation error for %s',
    async (path) => {
      await request(app.getHttpServer()).get(path).expect(400, {
        statusCode: 400,
        error: 'Bad Request',
        message: 'id_param_must_be_uuid'
      });
    }
  );
});
