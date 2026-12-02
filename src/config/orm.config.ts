import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { getDatabaseConfig } from './database.config';

export const getDataSourceOptions = getDatabaseConfig;

export default new DataSource(getDataSourceOptions());
