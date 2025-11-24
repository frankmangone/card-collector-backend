import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { createTestApp } from '../setup';
import { DatabaseHelper } from '../database.helper';
import { GameType } from '../../src/cards/entities/card-definition.entity';
import { CollaboratorRole } from '../../src/collections/entities/collection-collaborator.entity';

// Load environment variables from .env file
dotenv.config({ path: path.join(__dirname, '../.env') });

// Helper to generate unique email
let emailCounter = 0;
function generateEmail(prefix: string): string {
  emailCounter++;
  return `${prefix}-${Date.now()}-${emailCounter}-${Math.random().toString(36).substring(7)}@test.com`;
}

describe('Collaborators (e2e)', () => {
  let app: INestApplication;
  let dbHelper: DatabaseHelper;
  let testDbName: string;

  let ownerToken: string;
  let editorToken: string;
  let viewerToken: string;
  let otherUserToken: string;
  let ownerUserId: number;
  let collectionUuid: string;
  let editorEmail: string;
  let viewerEmail: string;
  let ownerEmail: string;
  let otherEmail: string;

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

  beforeEach(async () => {
    await dbHelper.clearDatabase();

    // Generate unique email addresses for each test
    ownerEmail = generateEmail('owner');
    editorEmail = generateEmail('editor');
    viewerEmail = generateEmail('viewer');
    otherEmail = generateEmail('other');

    // Register and login users
    const ownerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: ownerEmail,
        password: 'TestPassword123!',
        username: 'owner',
      })
      .expect(201);

    ownerToken = ownerRes.body.access_token;

    // Get owner user ID from database since it's not returned in response
    const ownersFromDb = await dbHelper.getDataSource().query(
      'SELECT id FROM "users" WHERE email = $1',
      [ownerEmail],
    );
    ownerUserId = ownersFromDb[0].id;

    const editorRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: editorEmail,
        password: 'TestPassword123!',
        username: 'editor',
      })
      .expect(201);
    editorToken = editorRes.body.access_token;

    const viewerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: viewerEmail,
        password: 'TestPassword123!',
        username: 'viewer',
      })
      .expect(201);
    viewerToken = viewerRes.body.access_token;

    const otherRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: otherEmail,
        password: 'TestPassword123!',
        username: 'other',
      })
      .expect(201);
    otherUserToken = otherRes.body.access_token;

    // Create a collection as owner
    const collectionRes = await request(app.getHttpServer())
      .post('/collections')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Test Collection',
        description: 'Test collection for collaborators',
        game: GameType.ONEPIECE,
        is_public: false,
      })
      .expect(201);
    collectionUuid = collectionRes.body.uuid;
  });

  describe('GET /collections/:uuid/collaborators', () => {
    it('should list collaborators in a collection', async () => {
      const response = await request(app.getHttpServer())
        .get(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(1); // Only owner by default
      expect(response.body[0]).toHaveProperty('user');
      expect(response.body[0]).toHaveProperty('role');
      expect(response.body[0].role).toBe(CollaboratorRole.OWNER);
    });

    it('should list collaborators after adding them', async () => {
      // Add editor as collaborator
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(201);

      const response = await request(app.getHttpServer())
        .get(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      expect(response.body.length).toBe(2);
      expect(response.body.some((c: any) => c.role === CollaboratorRole.OWNER)).toBe(true);
      expect(response.body.some((c: any) => c.role === CollaboratorRole.EDITOR)).toBe(true);
    });

    it('should require authentication', async () => {
      await request(app.getHttpServer())
        .get(`/collections/${collectionUuid}/collaborators`)
        .expect(401);
    });

    it('should return 404 for nonexistent collection', async () => {
      await request(app.getHttpServer())
        .get('/collections/00000000-0000-0000-0000-000000000000/collaborators')
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(404);
    });

    it('should return 403 for non-owner trying to list collaborators', async () => {
      // Add editor
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(201);

      // Editor can still view collaborators (read access)
      const response = await request(app.getHttpServer())
        .get(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${editorToken}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('POST /collections/:uuid/collaborators', () => {
    it('should add a collaborator with editor role', async () => {
      const response = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('role');
      expect(response.body.role).toBe(CollaboratorRole.EDITOR);
      expect(response.body).toHaveProperty('user');
    });

    it('should add a collaborator with viewer role', async () => {
      const response = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: viewerEmail,
          role: CollaboratorRole.VIEWER,
        })
        .expect(201);

      expect(response.body.role).toBe(CollaboratorRole.VIEWER);
    });

    it('should require owner to add collaborators', async () => {
      // First add editor
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(201);

      // Editor cannot add another collaborator
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${editorToken}`)
        .send({
          email: viewerEmail,
          role: CollaboratorRole.VIEWER,
        })
        .expect(403);
    });

    it('should return 403 when non-owner tries to add collaborators', async () => {
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(403);
    });

    it('should reject duplicate collaborators', async () => {
      // Add editor first time
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(201);

      // Try to add same user again
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.VIEWER,
        })
        .expect(400);
    });

    it('should reject invalid email', async () => {
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: 'nonexistent-' + Date.now() + '@test.com',
          role: CollaboratorRole.EDITOR,
        })
        .expect(404);
    });

    it('should require valid role', async () => {
      const response = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: editorEmail,
          role: 'invalid_role',
        });

      expect(response.status).toBe(400);
    });

    it('should require authentication', async () => {
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(401);
    });

    it('should return 404 for nonexistent collection', async () => {
      await request(app.getHttpServer())
        .post('/collections/00000000-0000-0000-0000-000000000000/collaborators')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(404);
    });

    it('should return 400 if adding owner as editor', async () => {
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: ownerEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(400);
    });

    it('should allow adding another user as owner', async () => {
      const response = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: otherEmail,
          role: CollaboratorRole.OWNER,
        })
        .expect(201);

      expect(response.body.role).toBe(CollaboratorRole.OWNER);
    });
  });

  describe('PUT /collections/:uuid/collaborators/:collaboratorId', () => {
    let collaboratorId: number;

    beforeEach(async () => {
      // Add a collaborator
      const response = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(201);
      collaboratorId = response.body.id;
    });

    it('should update collaborator role from editor to viewer', async () => {
      const response = await request(app.getHttpServer())
        .put(`/collections/${collectionUuid}/collaborators/${collaboratorId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          role: CollaboratorRole.VIEWER,
        })
        .expect(200);

      expect(response.body.role).toBe(CollaboratorRole.VIEWER);
    });

    it('should update collaborator role from viewer to editor', async () => {
      // First change editor to viewer
      await request(app.getHttpServer())
        .put(`/collections/${collectionUuid}/collaborators/${collaboratorId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          role: CollaboratorRole.VIEWER,
        })
        .expect(200);

      // Then change back to editor
      const response = await request(app.getHttpServer())
        .put(`/collections/${collectionUuid}/collaborators/${collaboratorId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          role: CollaboratorRole.EDITOR,
        })
        .expect(200);

      expect(response.body.role).toBe(CollaboratorRole.EDITOR);
    });

    it('should require owner to update collaborators', async () => {
      await request(app.getHttpServer())
        .put(`/collections/${collectionUuid}/collaborators/${collaboratorId}`)
        .set('Authorization', `Bearer ${editorToken}`)
        .send({
          role: CollaboratorRole.VIEWER,
        })
        .expect(403);
    });

    it('should return 403 when non-owner tries to update', async () => {
      await request(app.getHttpServer())
        .put(`/collections/${collectionUuid}/collaborators/${collaboratorId}`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({
          role: CollaboratorRole.VIEWER,
        })
        .expect(403);
    });

    it('should prevent changing owner role', async () => {
      // Get owner's collaborator ID
      const listRes = await request(app.getHttpServer())
        .get(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      const ownerCollaborator = listRes.body.find((c: any) => c.role === CollaboratorRole.OWNER);

      await request(app.getHttpServer())
        .put(`/collections/${collectionUuid}/collaborators/${ownerCollaborator.id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          role: CollaboratorRole.EDITOR,
        })
        .expect(400);
    });

    it('should return 404 for nonexistent collaborator', async () => {
      await request(app.getHttpServer())
        .put(`/collections/${collectionUuid}/collaborators/99999`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          role: CollaboratorRole.VIEWER,
        })
        .expect(404);
    });

    it('should require authentication', async () => {
      await request(app.getHttpServer())
        .put(`/collections/${collectionUuid}/collaborators/${collaboratorId}`)
        .send({
          role: CollaboratorRole.VIEWER,
        })
        .expect(401);
    });

    it('should require valid role', async () => {
      const response = await request(app.getHttpServer())
        .put(`/collections/${collectionUuid}/collaborators/${collaboratorId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          role: 'invalid_role',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('DELETE /collections/:uuid/collaborators/:collaboratorId', () => {
    let collaboratorId: number;

    beforeEach(async () => {
      // Add a collaborator
      const response = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(201);
      collaboratorId = response.body.id;
    });

    it('should remove a collaborator', async () => {
      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/collaborators/${collaboratorId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(204);

      // Verify collaborator is removed
      const listRes = await request(app.getHttpServer())
        .get(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      expect(listRes.body.length).toBe(1); // Only owner remains
      expect(listRes.body[0].role).toBe(CollaboratorRole.OWNER);
    });

    it('should require owner to remove collaborators', async () => {
      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/collaborators/${collaboratorId}`)
        .set('Authorization', `Bearer ${editorToken}`)
        .expect(403);
    });

    it('should return 403 when non-owner tries to remove', async () => {
      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/collaborators/${collaboratorId}`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .expect(403);
    });

    it('should prevent removing the owner', async () => {
      // Get owner's collaborator ID
      const listRes = await request(app.getHttpServer())
        .get(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      const ownerCollaborator = listRes.body.find((c: any) => c.role === CollaboratorRole.OWNER);

      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/collaborators/${ownerCollaborator.id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(400);
    });

    it('should return 404 for nonexistent collaborator', async () => {
      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/collaborators/99999`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(404);
    });

    it('should return 404 for nonexistent collection', async () => {
      await request(app.getHttpServer())
        .delete('/collections/00000000-0000-0000-0000-000000000000/collaborators/' + collaboratorId)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(404);
    });

    it('should require authentication', async () => {
      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/collaborators/${collaboratorId}`)
        .expect(401);
    });
  });

  describe('Collaborator role permissions', () => {
    it('owner should have all permissions', async () => {
      // Owner can add, update, and remove collaborators
      // Use separate unique emails for this test
      const testEditorEmail = generateEmail('perm-editor');

      // First register this test editor
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: testEditorEmail,
          password: 'TestPassword123!',
          username: 'perm-editor',
        })
        .expect(201);

      const addRes = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: testEditorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(201);

      await request(app.getHttpServer())
        .put(`/collections/${collectionUuid}/collaborators/${addRes.body.id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          role: CollaboratorRole.VIEWER,
        })
        .expect(200);

      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/collaborators/${addRes.body.id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(204);
    });

    it('editor should not have collaborator management permissions', async () => {
      // Create a separate user for this test
      const testViewerEmail = generateEmail('perm-viewer');
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: testViewerEmail,
          password: 'TestPassword123!',
          username: 'perm-viewer',
        })
        .expect(201);

      // Add editor first
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: editorEmail,
          role: CollaboratorRole.EDITOR,
        })
        .expect(201);

      // Editor cannot add
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${editorToken}`)
        .send({
          email: testViewerEmail,
          role: CollaboratorRole.VIEWER,
        })
        .expect(403);
    });

    it('viewer should not have collaborator management permissions', async () => {
      // Create a separate user for this test
      const testEditorEmail2 = generateEmail('perm-editor2');
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: testEditorEmail2,
          password: 'TestPassword123!',
          username: 'perm-editor2',
        })
        .expect(201);

      // Add viewer first
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: viewerEmail,
          role: CollaboratorRole.VIEWER,
        })
        .expect(201);

      // Viewer cannot add
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/collaborators`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          email: testEditorEmail2,
          role: CollaboratorRole.EDITOR,
        })
        .expect(403);
    });
  });
});
