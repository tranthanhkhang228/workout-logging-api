import { validate, version } from 'uuid';
import { generateId } from '~/core/helpers/id.helper';

it('generates distinct version 7 UUIDs', () => {
  const id = generateId();
  expect(validate(id)).toBe(true);
  expect(version(id)).toBe(7);
  expect(generateId()).not.toBe(id);
});
