import { z } from 'zod';
import {
  DEFAULT_PAGE_SIZE,
  MAX_BATCH_SIZE,
  MAX_PAGE_SIZE,
  MAX_SET_COUNT,
  MAX_WEIGHT
} from '~/workout-entries/constants/workout.constant';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';

const validText = (value: string): boolean =>
  value.trim().length > 0 &&
  !value.includes('\0') &&
  !/\p{Surrogate}/u.test(value) &&
  Buffer.byteLength(value) <= 512;

const text = z
  .string()
  .trim()
  .refine(validText, 'Expected 1 to 512 UTF-8 bytes');
const unit = z.nativeEnum(WeightUnitEnum);
export const workoutTimestampSchema = z
  .string()
  .datetime({ offset: true })
  .refine(
    (value) =>
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(
        value
      ) &&
      !value.startsWith('0000') &&
      !Number.isNaN(Date.parse(value)),
    'Expected an RFC 3339 timestamp with an explicit offset and millisecond precision'
  )
  .transform((value) => new Date(value).toISOString())
  .refine(
    (value) => /^\d{4}-/.test(value) && !value.startsWith('0000'),
    'Expected a UTC year between 0001 and 9999'
  );

export const userIdSchema = z
  .string()
  .refine(
    validText,
    'Expected a nonblank client identifier of up to 512 UTF-8 bytes'
  );
export const retryKeySchema = text.optional();

const set = z
  .object({
    reps: z.number().int().min(1).max(2147483647),
    weight: z.number().finite().min(0).max(MAX_WEIGHT),
    unit
  })
  .strict();

const entry = z
  .object({
    date: workoutTimestampSchema,
    exerciseName: text,
    sets: z.array(set).min(1).max(MAX_SET_COUNT),
    muscleGroup: text.optional()
  })
  .strict();

export const loggingSchema = z.union([
  entry.transform((value) => [value]),
  z
    .object({ entries: z.array(entry).min(1).max(MAX_BATCH_SIZE) })
    .strict()
    .transform(({ entries }) => entries)
]);

const period = {
  from: workoutTimestampSchema.optional(),
  to: workoutTimestampSchema.optional()
};

const validPeriod = ({ from, to }: PeriodDto): boolean =>
  from === undefined || to === undefined || from < to;

export const historySchema = z
  .object({
    ...period,
    exerciseName: text.optional(),
    muscleGroup: text.optional(),
    unit: unit.optional(),
    limit: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .pipe(z.number().int().min(1).max(MAX_PAGE_SIZE))
      .optional()
      .transform((value) => value ?? DEFAULT_PAGE_SIZE),
    cursor: z.string().min(1).max(1024).optional()
  })
  .strict()
  .refine(validPeriod, 'from must precede to');

export const recordsSchema = z
  .object({
    ...period,
    exerciseName: text,
    unit: unit.default(WeightUnitEnum.Kg),
    compareFrom: workoutTimestampSchema.optional(),
    compareTo: workoutTimestampSchema.optional()
  })
  .strict()
  .refine(validPeriod, 'from must precede to')
  .refine(
    ({ compareFrom, compareTo }) =>
      (compareFrom === undefined && compareTo === undefined) ||
      (compareFrom !== undefined &&
        compareTo !== undefined &&
        compareFrom < compareTo),
    'Provide both comparison bounds with compareFrom before compareTo'
  );

export class PeriodDto {
  from?: string;
  to?: string;
}

export class HistoryDto extends PeriodDto {
  exerciseName?: string;
  muscleGroup?: string;
  unit?: WeightUnitEnum;
  limit: number;
  cursor?: string;
}

export class RecordsDto extends PeriodDto {
  exerciseName: string;
  unit: WeightUnitEnum;
  compareFrom?: string;
  compareTo?: string;
}

export class WorkoutEntryDto implements z.infer<typeof entry> {
  date: string;
  exerciseName: string;
  muscleGroup?: string;
  sets: z.infer<typeof set>[];
}
