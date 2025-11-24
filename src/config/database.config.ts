import { registerAs } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import * as path from 'path';

export const databaseConfig = registerAs(
  'database',
  (): TypeOrmModuleOptions => {
    return {
      type: 'postgres',
      host: process.env.DB_HOST || '',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USER || '',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || '',
      entities: [path.join(__dirname, '../**/*.entity{.ts,.js}')],
      migrations: [path.join(__dirname, '../migrations/*.{ts,js}')],
      migrationsTableName: 'migrations',
      synchronize: process.env.NODE_ENV !== 'production',
      logging: process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test',
      dropSchema: false,
    };
  },
);

export const getDatabaseConfig = (
  configService: any,
): TypeOrmModuleOptions => {
  return configService.get('database');
};
