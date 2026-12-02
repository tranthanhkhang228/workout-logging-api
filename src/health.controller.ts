import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ApiPublicController } from './libs/swagger-helper/decorators/api-public-controller.decorator';

@ApiTags('Health')
@ApiPublicController<HealthController>()
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Health check' })
  @ApiOkResponse({
    description: 'The HTTP service is running.',
    schema: {
      type: 'object',
      required: ['status'],
      properties: { status: { type: 'string', enum: ['ok'] } }
    }
  })
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
