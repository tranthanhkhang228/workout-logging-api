import { validate, version } from 'uuid';
import { generateId } from '../src/id';

it('generates distinct version 7 UUIDs', () => {
  const id = generateId();
  expect(validate(id)).toBe(true);
  expect(version(id)).toBe(7);
  expect(generateId()).not.toBe(id);
});
