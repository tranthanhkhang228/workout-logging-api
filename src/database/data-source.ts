import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { loadEnvironment, readDatabaseOptions } from '../config';

loadEnvironment();

export default new DataSource(readDatabaseOptions());
