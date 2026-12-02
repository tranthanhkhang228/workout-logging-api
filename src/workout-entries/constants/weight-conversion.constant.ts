import type { MathJsInstance } from 'mathjs' with { 'resolution-mode': 'import' };
import { createRequire } from 'node:module';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';

// Math.js exposes a CommonJS entry point and shares its ESM type declarations.
const { bignumber, unit } = createRequire(__filename)('mathjs') as Pick<
  MathJsInstance,
  'bignumber' | 'unit'
>;

const kilogramsPerUnit = (mathUnit: string): string =>
  unit(bignumber(1), mathUnit).toNumeric(WeightUnitEnum.Kg).toString();

export const KILOGRAMS_PER_UNIT = {
  [WeightUnitEnum.Kg]: '1',
  [WeightUnitEnum.Lb]: kilogramsPerUnit(WeightUnitEnum.Lb),
  [WeightUnitEnum.Stone]: kilogramsPerUnit('stone')
} satisfies Record<WeightUnitEnum, string>;
