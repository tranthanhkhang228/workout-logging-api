import { validateSync } from 'class-validator';
import { IsAllowedString } from '~/core/decorators/is-allowed-string.decorator';

class ExerciseInput {
  @IsAllowedString()
  name!: unknown;
}

describe('IsAllowedString', () => {
  it.each(['Bench Press', 'Café 😀', ''])(
    'accepts well-formed string %j',
    (name) => {
      expect(
        validateSync(Object.assign(new ExerciseInput(), { name }))
      ).toEqual([]);
    }
  );

  it.each([
    [
      'Bench\u0000Press',
      'notContains',
      'name must not contain null characters (U+0000)'
    ],
    [
      'Bench\uD83D',
      'matches',
      'name must not contain unpaired Unicode surrogates'
    ],
    [
      '\uDE00Press',
      'matches',
      'name must not contain unpaired Unicode surrogates'
    ],
    [42, 'isString', 'name must be a string']
  ])(
    'rejects %j with the corresponding constraint',
    (name, constraint, message) => {
      expect(
        validateSync(Object.assign(new ExerciseInput(), { name }))
      ).toMatchObject([
        {
          property: 'name',
          constraints: { [constraint]: message }
        }
      ]);
    }
  );
});
