import { DataSource } from 'typeorm';
import {
  clearDataSource,
  getDataSource,
  setDataSource
} from '~/libs/typeorm-helper/helpers/data-source.helper';

describe('data source registration', () => {
  afterEach((): void => clearDataSource());

  it('returns the most recently registered data source and removes it when cleared', (): void => {
    const initial = new DataSource({ type: 'postgres' });
    const replacement = new DataSource({ type: 'postgres' });

    expect(setDataSource(initial)).toBe(initial);
    expect(getDataSource()).toBe(initial);
    setDataSource(replacement);
    expect(getDataSource()).toBe(replacement);

    clearDataSource();
    expect(() => getDataSource()).toThrow(
      'Data source has not been initialized.'
    );
  });
});
