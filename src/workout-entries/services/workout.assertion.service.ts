import {
  BadRequestException,
  ConflictException,
  Injectable
} from '@nestjs/common';
import { isUUID, maxLength } from 'class-validator';
import { createHash } from 'node:crypto';
import { isAllowedString } from '~/core/decorators/is-allowed-string.decorator';
import { MAX_IDEMPOTENCY_KEY_LENGTH } from '~/workout-entries/constants/workout.constant';
import { HistoryQuery } from '~/workout-entries/http/dto/history.query';
import { normalizeWorkoutTimestamp } from '~/workout-entries/http/dto/workout-validation.decorator';
import { WorkoutCursor } from '~/workout-entries/types/workout-cursor.type';

@Injectable()
export class WorkoutAssertionService {
  readRetryKey(key?: string): string | undefined {
    if (key === undefined) return undefined;

    const trimmed = key.trim();
    if (
      !trimmed ||
      !isAllowedString(trimmed) ||
      !maxLength(trimmed, MAX_IDEMPOTENCY_KEY_LENGTH)
    ) {
      throw new BadRequestException('invalid_idempotency_key');
    }

    return trimmed;
  }

  cursorScope(userId: string, filters: HistoryQuery): string {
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
      if (
        decoded !== null &&
        typeof decoded === 'object' &&
        'date' in decoded &&
        'id' in decoded &&
        'scope' in decoded &&
        Object.keys(decoded).length === 3 &&
        decoded.scope === scope &&
        typeof decoded.id === 'string' &&
        isUUID(decoded.id) &&
        bytes.toString('base64url') === token
      ) {
        const date = normalizeWorkoutTimestamp(decoded.date);
        if (date !== undefined) return { date, id: decoded.id, scope };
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
