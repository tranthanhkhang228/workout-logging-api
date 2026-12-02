import {
  BadRequestException,
  ConflictException,
  Injectable
} from '@nestjs/common';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import {
  HistoryDto,
  workoutTimestampSchema
} from '~/workout-entries/http/dto/workout.dto';
import { WorkoutCursor } from '~/workout-entries/types/workout-cursor.type';

const cursorSchema = z
  .object({
    date: workoutTimestampSchema,
    id: z.string().uuid(),
    scope: z.string()
  })
  .strict();

@Injectable()
export class WorkoutAssertionService {
  parse<Value>(
    schema: z.ZodType<Value, z.ZodTypeDef, unknown>,
    input: unknown
  ): Value {
    const result = schema.safeParse(input);
    if (!result.success) {
      throw new BadRequestException(
        result.error.issues.map(({ path, message }) =>
          path.length ? `${path.join('.')}: ${message}` : message
        )
      );
    }
    return result.data;
  }

  cursorScope(userId: string, filters: HistoryDto): string {
    const { from, to, exerciseName, muscleGroup, unit } = filters;
    return createHash('sha256')
      .update(
        JSON.stringify([userId, from, to, exerciseName, muscleGroup, unit])
      )
      .digest('hex');
  }

  readCursor(token: string, scope: string): WorkoutCursor {
    const bytes = Buffer.from(token, 'base64url');
    try {
      const decoded: unknown = JSON.parse(bytes.toString('utf8'));
      const cursor = cursorSchema.parse(decoded);
      if (cursor.scope === scope && bytes.toString('base64url') === token) {
        return cursor;
      }
    } catch {
      throw new BadRequestException('invalid_cursor');
    }
    throw new BadRequestException('invalid_cursor');
  }

  assertRetryMatches(storedHash: string, hash: string): void {
    if (storedHash !== hash) {
      throw new ConflictException('idempotency_key_conflict');
    }
  }
}
