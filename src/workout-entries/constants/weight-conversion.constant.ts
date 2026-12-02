import type { MathJsInstance } from 'mathjs' with { 'resolution-mode': 'import' };
import { createRequire } from 'node:module';
import { WeightUnitEnum } from '~/workout-entries/enums/weight-unit.enum';

// Math.js exposes a CommonJS entry point and shares its ESM type declarations.
const { bignumber, unit } = createRequire(__filename)('mathjs') as Pick<
  MathJsInstance,
  'bignumber' | 'unit'
>;

export const KILOGRAMS_PER_UNIT = {
  [WeightUnitEnum.Kg]: '1',
  [WeightUnitEnum.Lb]: unit(bignumber(1), WeightUnitEnum.Lb)
    .toNumeric(WeightUnitEnum.Kg)
    .toString()
} satisfies Record<WeightUnitEnum, string>;
