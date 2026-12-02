import {
  BadRequestException,
  createParamDecorator,
  ExecutionContext
} from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';
import { Allow, isUUID } from 'class-validator';
import { Request } from 'express';
import {
  DEFAULT_CURSOR_LIMIT,
  MAX_CURSOR_LIMIT
} from '~/core/constants/app.constant';

export interface CursorPaginationParams {
  limit: number;
  after?: string;
  before?: string;
}

export interface CursorPaginationInputParams {
  limit?: string;
  after?: string;
  before?: string;
}

const getLimit = (raw: unknown): number => {
  if (raw === undefined) return DEFAULT_CURSOR_LIMIT;
  const value = typeof raw === 'string' ? raw.trim() : '';
  const parsed = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(parsed) || parsed < 1) {
    throw new BadRequestException('invalid_pagination_limit');
  }
  return Math.min(parsed, MAX_CURSOR_LIMIT);
};

const getCursor = (raw: unknown): string | undefined => {
  if (raw === undefined) return undefined;
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!isUUID(value)) throw new BadRequestException('invalid_cursor');
  return value;
};

const parsePagination = createParamDecorator<
  Required<CursorPaginationInputParams>,
  CursorPaginationParams
>((names, context: ExecutionContext) => {
  const { query } = context.switchToHttp().getRequest<Request>();
  const after = getCursor(query[names.after]);
  const before = getCursor(query[names.before]);
  if (after && before) {
    throw new BadRequestException('pagination_cursors_are_mutually_exclusive');
  }
  return { limit: getLimit(query[names.limit]), after, before };
});

const getPaginationNames = (
  options?: CursorPaginationInputParams
): Required<CursorPaginationInputParams> => ({
  limit: options?.limit ?? 'limit',
  after: options?.after ?? 'after',
  before: options?.before ?? 'before'
});

export const AllowCursorPagination =
  (options?: CursorPaginationInputParams): ClassDecorator =>
  (target): void => {
    // The query DTO's allowlist sees fields validated separately by CursorPagination.
    for (const name of Object.values(getPaginationNames(options))) {
      Allow()(target.prototype as object, name);
    }
  };

export const CursorPagination = (
  options?: CursorPaginationInputParams
): ParameterDecorator => {
  const names = getPaginationNames(options);
  const paginate = parsePagination(names);
  return (target, key, index): void => {
    paginate(target, key, index);
    if (key === undefined) return;
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    if (!descriptor) return;

    ApiQuery({
      name: names.limit,
      schema: {
        default: DEFAULT_CURSOR_LIMIT,
        type: 'integer',
        minimum: 1,
        maximum: MAX_CURSOR_LIMIT
      },
      required: false
    })(target, key, descriptor);
    ApiQuery({
      name: names.after,
      schema: { type: 'string', format: 'uuid' },
      description: 'Return older items after this cursor.',
      required: false
    })(target, key, descriptor);
    ApiQuery({
      name: names.before,
      schema: { type: 'string', format: 'uuid' },
      description: 'Return newer items before this cursor.',
      required: false
    })(target, key, descriptor);
  };
};
