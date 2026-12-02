import {
  Controller,
  INestApplication,
  Post,
  UploadedFiles,
  UseInterceptors
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Server } from 'node:http';
import request from 'supertest';
import { multerConfig } from '~/config/multer.config';
import {
  APP_UPLOAD_FILE_COUNT_LIMIT,
  APP_UPLOAD_FILE_SIZE_LIMIT_BYTES
} from '~/core/constants/app.constant';

@Controller('uploads')
class UploadController {
  @Post()
  @UseInterceptors(FilesInterceptor('files'))
  upload(@UploadedFiles() files: unknown[]): { count: number } {
    return { count: files.length };
  }
}

describe('multerConfig', () => {
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [multerConfig],
      controllers: [UploadController]
    }).compile();
    app = module.createNestApplication<INestApplication<Server>>();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('accepts the configured number of files', async () => {
    const upload = request(app.getHttpServer()).post('/uploads');
    for (let index = 0; index < APP_UPLOAD_FILE_COUNT_LIMIT; index += 1) {
      upload.attach('files', Buffer.from('workout'), `upload-${index}.txt`);
    }
    await upload.expect(201, { count: APP_UPLOAD_FILE_COUNT_LIMIT });
  });

  it('rejects one file above the configured count', async () => {
    const upload = request(app.getHttpServer()).post('/uploads');
    for (let index = 0; index <= APP_UPLOAD_FILE_COUNT_LIMIT; index += 1) {
      upload.attach('files', Buffer.from('workout'), `upload-${index}.txt`);
    }
    await upload.expect(400, {
      statusCode: 400,
      error: 'Bad Request',
      message: 'Too many files'
    });
  });

  it('rejects a file above the configured size', async () => {
    const file = Buffer.alloc(APP_UPLOAD_FILE_SIZE_LIMIT_BYTES + 1);
    await request(app.getHttpServer())
      .post('/uploads')
      .attach('files', file, 'upload.txt')
      .expect(413, {
        statusCode: 413,
        error: 'Payload Too Large',
        message: 'File too large'
      });
  });
});
