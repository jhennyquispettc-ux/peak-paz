import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfig } from '../config/app.config.js';
import { databaseSsl } from './database-ssl.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        type: 'postgres',
        host: config.db.host,
        port: config.db.port,
        username: config.db.user,
        password: config.db.password,
        database: config.db.name,
        ssl: databaseSsl(config.db.ssl, config.db.sslCa),
        poolSize: config.db.poolSize,
        autoLoadEntities: true,
        migrations: [join(import.meta.dirname, 'migrations', '*.js')],
        migrationsRun: true,
        uuidExtension: 'pgcrypto',
        synchronize: false,
        logging: config.db.logging,
      }),
    }),
  ],
})
export class DatabaseModule {}
