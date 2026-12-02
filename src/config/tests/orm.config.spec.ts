import { DataSource } from 'typeorm';

jest.mock('../database.config', () => ({
  getDatabaseConfig: jest.fn(() => ({
    type: 'postgres',
    database: 'migration-test',
    synchronize: false
  }))
}));

import { getDatabaseConfig } from '../database.config';
import migrationDataSource, { getDataSourceOptions } from '../orm.config';

describe('TypeORM CLI configuration', () => {
  it('exports a migration data source using the shared configuration', () => {
    expect(getDataSourceOptions).toBe(getDatabaseConfig);
    expect(migrationDataSource).toBeInstanceOf(DataSource);
    expect(migrationDataSource.options).toMatchObject({
      type: 'postgres',
      database: 'migration-test',
      synchronize: false
    });
  });
});
