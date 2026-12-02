import { ApiProperty } from '@nestjs/swagger';

export abstract class CursorPaginationResponse {
  @ApiProperty({ type: String, format: 'uuid', nullable: true, example: null })
  nextCursor: string | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  message: string | null;

  abstract items: unknown[];
}
