import 'dotenv/config';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { databaseSsl } from './database-ssl.js';

const sourceRoot = join(import.meta.dirname, '..');
const extension = import.meta.filename.endsWith('.ts') ? 'ts' : 'js';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: databaseSsl(process.env.DB_SSL === 'true', process.env.DB_SSL_CA ?? ''),
  poolSize: 2,
  entities: [
    join(sourceRoot, 'modules', '**', 'entities', `*.entity.${extension}`),
    join(
      sourceRoot,
      'modules',
      '**',
      'infrastructure',
      'persistence',
      `*.entity.${extension}`,
    ),
  ],
  migrations: [join(sourceRoot, 'database', 'migrations', `*.${extension}`)],
  uuidExtension: 'pgcrypto',
  synchronize: false,
  logging: process.env.DB_LOGS === 'true',
});
