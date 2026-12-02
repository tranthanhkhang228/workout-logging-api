import { DataSource } from 'typeorm';

let dataSourceRef: DataSource | null = null;

export const setDataSource = (dataSource: DataSource): DataSource => {
  dataSourceRef = dataSource;
  return dataSource;
};

export const getDataSource = (): DataSource => {
  if (!dataSourceRef) {
    throw new Error('Data source has not been initialized.');
  }

  return dataSourceRef;
};

export const clearDataSource = (): void => {
  dataSourceRef = null;
};
