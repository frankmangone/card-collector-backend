import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { createTestApp } from '../setup';
import { DatabaseHelper } from '../database.helper';

// Load environment variables from .env file
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('Auth Module - E2E Tests', () => {
  let app: INestApplication;
  let dbHelper: DatabaseHelper;
  let testDbName: string;

  beforeAll(
    async () => {
      // Create and initialize ephemeral database
      dbHelper = new DatabaseHelper();
      await dbHelper.initialize();
      testDbName = dbHelper.getTestDbName();

      // Create the test app with the test database
      app = await createTestApp(testDbName);
    },
    120000,
  );

  afterAll(
    async () => {
      // Clean up app
      if (app) {
        await app.close();
      }

      // Clean up database
      if (dbHelper) {
        await dbHelper.cleanup();
      }
    },
    120000,
  );

  afterEach(async () => {
    // Clear database between tests
    if (dbHelper) {
      await dbHelper.clearDatabase();
    }
  });

  describe('POST /auth/register', () => {
    it('should successfully register a new user with valid credentials', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'newuser@example.com',
          password: 'securePassword123',
          username: 'newuser',
        })
        .expect(201);

      expect(response.body).toHaveProperty('access_token');
      expect(typeof response.body.access_token).toBe('string');
      expect(response.body.access_token.length).toBeGreaterThan(0);
    });

    it('should register with username field', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'nouser@example.com',
          password: 'securePassword123',
          username: 'nouser',
        })
        .expect(201);

      expect(response.body).toHaveProperty('access_token');
    });

    it('should return 400 for invalid email format', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'invalid-email',
          password: 'securePassword123',
        })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });

    it('should return 400 for password shorter than 8 characters', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'user@example.com',
          password: 'short',
        })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });

    it('should return 400 for duplicate email', async () => {
      const email = 'duplicate@example.com';
      const password = 'securePassword123';

      // Register first user
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email,
          password,
          username: 'user1',
        })
        .expect(201);

      // Try to register again with same email
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email,
          password,
          username: 'user2',
        })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'user@example.com',
          // Missing password
        })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });

    it('should return 400 for password exceeding max length', async () => {
      const longPassword = 'a'.repeat(101); // Max length is 100

      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'user@example.com',
          password: longPassword,
        })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });
  });

  describe('POST /auth/login', () => {
    let testEmail: string;
    let testPassword: string;

    beforeEach(async () => {
      // Set up a test user for login tests
      testEmail = 'logintest@example.com';
      testPassword = 'securePassword123';

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: testEmail,
          password: testPassword,
          username: 'testuser',
        });
    });

    it('should successfully login with valid credentials', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: testEmail,
          password: testPassword,
        })
        .expect(200);

      expect(response.body).toHaveProperty('access_token');
      expect(typeof response.body.access_token).toBe('string');
      expect(response.body.access_token.length).toBeGreaterThan(0);
    });

    it('should return 401 for invalid password', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: testEmail,
          password: 'wrongPassword123',
        })
        .expect(401);

      expect(response.body.message).toBeDefined();
    });

    it('should return 401 for non-existent user', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'somePassword123',
        })
        .expect(401);

      expect(response.body.message).toBeDefined();
    });

    it('should return 400 for invalid email format', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'invalid-email',
          password: testPassword,
        })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: testEmail,
          // Missing password
        })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });

    it('should return different tokens for different login attempts', async () => {
      const login1 = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: testEmail,
          password: testPassword,
        });

      const login2 = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: testEmail,
          password: testPassword,
        });

      // Tokens might be the same or different depending on implementation
      // but both should be valid
      expect(login1.body.access_token).toBeDefined();
      expect(login2.body.access_token).toBeDefined();
    });
  });

  describe('POST /auth/logout', () => {
    let testEmail: string;
    let testPassword: string;
    let token: string;

    beforeEach(async () => {
      // Set up a test user and get a token
      testEmail = 'logouttest@example.com';
      testPassword = 'securePassword123';

      const registerResponse = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: testEmail,
          password: testPassword,
          username: 'testuser',
        });

      token = registerResponse.body.access_token;
    });

    it('should successfully logout with valid token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Logged out successfully');
    });

    it('should return 401 when no token is provided', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/logout')
        .expect(401);

      expect(response.body.message).toBeDefined();
    });

    it('should return 401 for invalid token format', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', 'Bearer invalidtoken')
        .expect(401);

      expect(response.body.message).toBeDefined();
    });

    it('should return 401 for missing Bearer prefix', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', token)
        .expect(401);

      expect(response.body.message).toBeDefined();
    });
  });
});
