import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { createTestApp } from '../setup';
import { DatabaseHelper } from '../database.helper';

// Load environment variables from .env file
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('Users Module - E2E Tests', () => {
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

  describe('GET /users/me', () => {
    let token: string;
    let testEmail: string;
    let testUsername: string;

    beforeEach(async () => {
      // Register and login to get a token
      testEmail = 'profiletest@example.com';
      testUsername = 'testuser';

      const registerResponse = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: testEmail,
          password: 'securePassword123',
          username: testUsername,
        });

      token = registerResponse.body.access_token;
    });

    it('should return current user profile with valid token', async () => {
      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('uuid');
      expect(response.body).toHaveProperty('email');
      expect(response.body).toHaveProperty('username');
      expect(response.body).toHaveProperty('created_at');
      expect(response.body).toHaveProperty('updated_at');

      // Verify the data matches what we registered
      expect(response.body.email).toBe(testEmail);
      expect(response.body.username).toBe(testUsername);

      // Password hash should NOT be returned
      expect(response.body).not.toHaveProperty('password_hash');
    });

    it('should have valid UUID format', async () => {
      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // UUID v4 format check (basic)
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      expect(response.body.uuid).toMatch(uuidRegex);
    });

    it('should have timestamps in ISO 8601 format', async () => {
      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
      expect(response.body.created_at).toMatch(isoRegex);
      expect(response.body.updated_at).toMatch(isoRegex);
    });

    it('should return 401 when no token is provided', async () => {
      const response = await request(app.getHttpServer())
        .get('/users/me')
        .expect(401);

      expect(response.body.message).toBeDefined();
    });

    it('should return 401 for invalid token format', async () => {
      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', 'Bearer invalidtoken')
        .expect(401);

      expect(response.body.message).toBeDefined();
    });

    it('should return 401 for missing Bearer prefix', async () => {
      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', token)
        .expect(401);

      expect(response.body.message).toBeDefined();
    });

    it('should return 401 for expired or tampered token', async () => {
      const tamperedToken = token.slice(0, -5) + '00000'; // Corrupt the token

      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${tamperedToken}`)
        .expect(401);

      expect(response.body.message).toBeDefined();
    });

    it('should handle user without optional avatar_url field', async () => {
      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // avatar_url may or may not be present, but should be null if present
      if (response.body.hasOwnProperty('avatar_url')) {
        expect(response.body.avatar_url).toBeNull();
      }
    });
  });

  describe('User Profile Consistency', () => {
    it('should maintain consistent user data across multiple requests', async () => {
      const registerResponse = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'consistency@example.com',
          password: 'securePassword123',
          username: 'consistentuser',
        })
        .expect(201);

      const token = registerResponse.body.access_token;

      // First profile request
      const profile1 = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Second profile request
      const profile2 = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Profiles should be identical
      expect(profile1.body.id).toBe(profile2.body.id);
      expect(profile1.body.uuid).toBe(profile2.body.uuid);
      expect(profile1.body.email).toBe(profile2.body.email);
      expect(profile1.body.username).toBe(profile2.body.username);
      expect(profile1.body.created_at).toBe(profile2.body.created_at);
    });

    it('should return correct user data for different users', async () => {
      // Create first user
      const user1Response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'user1@example.com',
          password: 'securePassword123',
          username: 'user1',
        })
        .expect(201);

      const token1 = user1Response.body.access_token;

      // Create second user
      const user2Response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'user2@example.com',
          password: 'securePassword123',
          username: 'user2',
        })
        .expect(201);

      const token2 = user2Response.body.access_token;

      // Get profiles
      const profile1 = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      const profile2 = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${token2}`)
        .expect(200);

      // Profiles should be different
      expect(profile1.body.email).toBe('user1@example.com');
      expect(profile2.body.email).toBe('user2@example.com');
      expect(profile1.body.uuid).not.toBe(profile2.body.uuid);
      expect(profile1.body.id).not.toBe(profile2.body.id);
    });
  });
});
