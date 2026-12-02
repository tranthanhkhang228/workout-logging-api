import { MulterModule } from '@nestjs/platform-express';
import {
  APP_UPLOAD_FILE_COUNT_LIMIT,
  APP_UPLOAD_FILE_SIZE_LIMIT_BYTES
} from '~/core/constants/app.constant';

export const multerConfig = MulterModule.register({
  limits: {
    fileSize: APP_UPLOAD_FILE_SIZE_LIMIT_BYTES,
    files: APP_UPLOAD_FILE_COUNT_LIMIT
  }
});
