import { DataSource } from 'typeorm';
import * as path from 'path';

/**
 * Helper class to manage ephemeral test databases.
 * Each test suite creates a unique database, syncs schema, and cleans up after tests.
 */
export class DatabaseHelper {
  private dataSource: DataSource;
  private testDbName: string;

  constructor() {}

  /**
   * Initialize a unique test database for this test suite.
   * Uses a timestamp-based name to avoid conflicts when running tests in parallel.
   */
  async initialize(): Promise<void> {
    // Create a unique database name for this test run
    this.testDbName = `tcg_test_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    // Create connection to default postgres database first
    const adminDataSource = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: 'postgres', // Connect to default postgres db
    });

    await adminDataSource.initialize();

    try {
      // Create the test database
      await adminDataSource.query(`CREATE DATABASE "${this.testDbName}"`);
    } finally {
      await adminDataSource.destroy();
    }

    // Now create the actual test data source
    // Use dropSchema to clear and synchronize to rebuild the schema from scratch
    this.dataSource = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: this.testDbName,
      entities: [path.join(__dirname, '../src/**/*.entity.ts')],
      migrations: [path.join(__dirname, '../src/migrations/*.ts')],
      migrationsTableName: 'migrations',
      synchronize: false, // Don't sync automatically
      logging: false, // Disable logging in tests
      dropSchema: false, // Let us control dropping manually
    });

    await this.dataSource.initialize();

    // Drop and recreate schema by dropping all tables
    try {
      await this.dataSource.dropDatabase();
    } catch (error) {
      // Ignore errors if database was empty
    }

    // Synchronize schema (recreate tables from entities)
    await this.dataSource.synchronize();
  }

  /**
   * Clean up the test database.
   * Drops the database and closes the connection.
   */
  async cleanup(): Promise<void> {
    if (this.dataSource && this.dataSource.isInitialized) {
      await this.dataSource.destroy();
    }

    // Drop the test database
    const adminDataSource = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: 'postgres',
    });

    await adminDataSource.initialize();

    try {
      // Terminate all connections to the test database
      await adminDataSource.query(`
        SELECT pg_terminate_backend(pg_stat_activity.pid)
        FROM pg_stat_activity
        WHERE pg_stat_activity.datname = '${this.testDbName}'
        AND pid <> pg_backend_pid()
      `);

      // Drop the database
      await adminDataSource.query(`DROP DATABASE IF EXISTS "${this.testDbName}"`);
    } finally {
      await adminDataSource.destroy();
    }
  }

  /**
   * Get the test database name.
   */
  getTestDbName(): string {
    if (!this.testDbName) {
      throw new Error('DatabaseHelper not initialized. Call initialize() first.');
    }
    return this.testDbName;
  }

  /**
   * Get the initialized data source for the test database.
   */
  getDataSource(): DataSource {
    if (!this.dataSource || !this.dataSource.isInitialized) {
      throw new Error('DatabaseHelper not initialized. Call initialize() first.');
    }
    return this.dataSource;
  }

  /**
   * Clear all tables in the test database (useful between tests).
   * Drops all tables and recreates the schema to ensure clean state.
   */
  async clearDatabase(): Promise<void> {
    const dataSource = this.getDataSource();

    // Get all tables
    const tables = await dataSource.query(`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public'
      AND tablename NOT IN ('migrations', 'migrations_lock')
    `);

    // Disable foreign key constraints temporarily
    await dataSource.query('SET session_replication_role = replica');

    try {
      // Drop each table explicitly (DROP CASCADE handles dependencies)
      for (const table of tables) {
        await dataSource.query(`DROP TABLE IF EXISTS "${table.tablename}" CASCADE`);
      }
    } finally {
      // Re-enable foreign key constraints
      await dataSource.query('SET session_replication_role = default');
    }

    // Recreate schema by synchronizing from entities
    await dataSource.synchronize();
  }
}
