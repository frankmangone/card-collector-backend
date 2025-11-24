import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import * as path from 'path';
import { AppModule } from '../src/app.module';

/**
 * Create a test NestJS application with ephemeral database configuration.
 * Sets up the app with validation pipes and connects to the test database.
 */
export async function createTestApp(testDbName?: string): Promise<INestApplication> {
  // Set test environment to disable logging
  process.env.NODE_ENV = 'test';

  // If a test database name is provided, set it in environment variables
  if (testDbName) {
    process.env.DB_NAME = testDbName;
  }

  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication();

  // Apply the same validation pipes as the main app
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  await app.init();
  return app;
}
