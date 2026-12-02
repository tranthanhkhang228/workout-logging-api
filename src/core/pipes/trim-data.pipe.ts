import { Injectable, PipeTransform } from '@nestjs/common';
import { isPlainObject } from 'lodash';

type TrimmedValue =
  | null
  | undefined
  | string
  | number
  | boolean
  | bigint
  | symbol
  | Date
  | TrimmedValue[]
  | { [key: string]: TrimmedValue };

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return isPlainObject(value);
};

@Injectable()
export class TrimDataPipe implements PipeTransform {
  transform(value: unknown): TrimmedValue {
    return this.trimDeep(value);
  }

  private trimDeep(data: unknown): TrimmedValue {
    if (Array.isArray(data)) {
      return data.map((item) => this.trimDeep(item));
    }

    if (isRecord(data)) {
      return Object.fromEntries(
        Object.entries(data).map(([key, value]) => [key, this.trimDeep(value)])
      );
    }

    if (typeof data === 'string') {
      return data.trim();
    }

    return data as TrimmedValue;
  }
}
