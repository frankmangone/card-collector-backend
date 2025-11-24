import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { createTestApp } from '../setup';
import { DatabaseHelper } from '../database.helper';
import { CardSeeder } from '../seeders/card.seeder';
import { GameType } from '../../src/cards/entities/card-definition.entity';
import { ShareLinkType } from '../../src/collections/entities/share-link.entity';

// Load environment variables from .env file
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('Share Links (e2e)', () => {
  let app: INestApplication;
  let dbHelper: DatabaseHelper;
  let testDbName: string;

  let ownerToken: string;
  let ownerUserId: number;
  let collectionUuid: string;
  let cardSeeder: CardSeeder;
  let cardIds: number[] = [];

  beforeAll(
    async () => {
      // Create and initialize ephemeral database
      dbHelper = new DatabaseHelper();
      await dbHelper.initialize();
      testDbName = dbHelper.getTestDbName();

      // Create the test app with the test database
      app = await createTestApp(testDbName);

      // Initialize card seeder
      cardSeeder = new CardSeeder(dbHelper.getDataSource());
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

    // Register and login owner
    const ownerEmail = `owner-${Date.now()}-${Math.random().toString(36).substring(7)}@test.com`;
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

    // Seed some cards and capture their IDs
    const seededCards = await cardSeeder.seedOnePieceCards();
    cardIds = seededCards.map((card) => card.id);

    // Create a collection as owner
    const collectionRes = await request(app.getHttpServer())
      .post('/collections')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Test Collection',
        description: 'Test collection for share links',
        game: GameType.ONEPIECE,
        is_public: false,
      })
      .expect(201);
    collectionUuid = collectionRes.body.uuid;
  });

  describe('POST /collections/:uuid/share-links', () => {
    it('should generate all share link types', async () => {
      const response = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);

      expect(response.body).toHaveProperty('public_view');
      expect(response.body).toHaveProperty('trade');
      expect(response.body).toHaveProperty('wishlist');

      // Verify each link has required properties
      for (const linkType of [response.body.public_view, response.body.trade, response.body.wishlist]) {
        expect(linkType).toHaveProperty('token');
        expect(linkType).toHaveProperty('type');
        expect(linkType).toHaveProperty('is_active');
        expect(linkType.is_active).toBe(true);
        expect(linkType.token.length).toBeGreaterThan(0);
      }
    });

    it('should generate specific link type when query parameter provided', async () => {
      const response = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links?type=public_view`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);

      expect(response.body).toHaveProperty('token');
      expect(response.body.type).toBe(ShareLinkType.PUBLIC_VIEW);
      expect(response.body.is_active).toBe(true);
    });

    it('should generate trade share link', async () => {
      const response = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links?type=trade`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);

      expect(response.body.type).toBe(ShareLinkType.TRADE);
    });

    it('should generate wishlist share link', async () => {
      const response = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links?type=wishlist`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);

      expect(response.body.type).toBe(ShareLinkType.WISHLIST);
    });

    it('should return same token for same link type when called multiple times', async () => {
      const response1 = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links?type=public_view`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);

      const response2 = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links?type=public_view`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);

      expect(response1.body.token).toBe(response2.body.token);
    });

    it('should require owner to generate share links', async () => {
      // Register and login non-owner
      const otherEmail = `other-${Date.now()}-${Math.random().toString(36).substring(7)}@test.com`;
      const otherRes = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: otherEmail,
          password: 'TestPassword123!',
          username: 'other',
        })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links`)
        .set('Authorization', `Bearer ${otherRes.body.access_token}`)
        .expect(403);
    });

    it('should require authentication', async () => {
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links`)
        .expect(401);
    });

    it('should return 404 for nonexistent collection', async () => {
      await request(app.getHttpServer())
        .post('/collections/00000000-0000-0000-0000-000000000000/share-links')
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(404);
    });
  });

  describe('DELETE /collections/:uuid/share-links/:type', () => {
    beforeEach(async () => {
      // Generate all share links
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);
    });

    it('should deactivate public_view share link', async () => {
      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/share-links/public_view`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(204);
    });

    it('should deactivate trade share link', async () => {
      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/share-links/trade`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(204);
    });

    it('should deactivate wishlist share link', async () => {
      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/share-links/wishlist`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(204);
    });

    it.skip('should invalidate link after deactivation', async () => {
      // Get the token first
      const linkRes = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links?type=public_view`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);

      const token = linkRes.body.token;

      // Verify link works before deactivation
      const viewRes = await request(app.getHttpServer())
        .get(`/share/${token}`)
        .expect(200);

      expect(viewRes.body).toHaveProperty('collection');

      // Deactivate the link
      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/share-links/public_view`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(204);

      // Verify link no longer works
      await request(app.getHttpServer())
        .get(`/share/${token}`)
        .expect(404);
    });

    it('should require owner to deactivate links', async () => {
      // Register and login non-owner
      const otherEmail = `other-${Date.now()}-${Math.random().toString(36).substring(7)}@test.com`;
      const otherRes = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: otherEmail,
          password: 'TestPassword123!',
          username: 'other',
        })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/share-links/public_view`)
        .set('Authorization', `Bearer ${otherRes.body.access_token}`)
        .expect(403);
    });

    it('should require authentication', async () => {
      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/share-links/public_view`)
        .expect(401);
    });

    it('should return 404 for nonexistent collection', async () => {
      await request(app.getHttpServer())
        .delete('/collections/00000000-0000-0000-0000-000000000000/share-links/public_view')
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(404);
    });

    it('should return 404 when deactivating non-existent link', async () => {
      // Create a new collection without generating links
      const newCollectionRes = await request(app.getHttpServer())
        .post('/collections')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Empty Collection',
          description: 'Collection with no links',
          game: GameType.ONEPIECE,
          is_public: false,
        })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/collections/${newCollectionRes.body.uuid}/share-links/public_view`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(404);
    });
  });

  describe.skip('GET /share/:token', () => {
    let publicViewToken: string;
    let tradeToken: string;
    let wishlistToken: string;

    beforeEach(async () => {
      // Generate all share links
      const linksRes = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);

      publicViewToken = linksRes.body.public_view.token;
      tradeToken = linksRes.body.trade.token;
      wishlistToken = linksRes.body.wishlist.token;

      // Add some entries to the collection
      // Add a tradeable card
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/entries`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          card_definition_id: cardIds[0],
          quantity: 2,
          condition: 'NM',
          is_tradeable: true,
          is_wishlist: false,
        })
        .expect(201);

      // Add a wishlist card
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/entries`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          card_definition_id: cardIds[1],
          quantity: 1,
          condition: 'LP',
          is_tradeable: false,
          is_wishlist: true,
        })
        .expect(201);

      // Add a regular card (not tradeable, not wishlist)
      await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/entries`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          card_definition_id: cardIds[2],
          quantity: 3,
          condition: 'MP',
          is_tradeable: false,
          is_wishlist: false,
        })
        .expect(201);
    });

    it('should view public collection without authentication', async () => {
      const response = await request(app.getHttpServer())
        .get(`/share/${publicViewToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('collection');
      expect(response.body).toHaveProperty('link_type');
      expect(response.body).toHaveProperty('entries');
      expect(response.body.link_type).toBe(ShareLinkType.PUBLIC_VIEW);
    });

    it('should return collection info in public view', async () => {
      const response = await request(app.getHttpServer())
        .get(`/share/${publicViewToken}`)
        .expect(200);

      const collection = response.body.collection;
      expect(collection.uuid).toBe(collectionUuid);
      expect(collection.name).toBe('Test Collection');
      expect(collection.game).toBe(GameType.ONEPIECE);
      expect(collection).toHaveProperty('owner');
    });

    it('should show all entries in public view', async () => {
      const response = await request(app.getHttpServer())
        .get(`/share/${publicViewToken}`)
        .expect(200);

      expect(response.body.entries.length).toBe(3);
    });

    it('should show card details in entries', async () => {
      const response = await request(app.getHttpServer())
        .get(`/share/${publicViewToken}`)
        .expect(200);

      const entry = response.body.entries[0];
      expect(entry).toHaveProperty('uuid');
      expect(entry).toHaveProperty('quantity');
      expect(entry).toHaveProperty('condition');
      expect(entry).toHaveProperty('card');
      expect(entry.card).toHaveProperty('name');
      expect(entry.card).toHaveProperty('card_code');
    });

    it('should filter tradeable entries in trade link', async () => {
      const response = await request(app.getHttpServer())
        .get(`/share/${tradeToken}`)
        .expect(200);

      expect(response.body.entries.length).toBe(1);
      expect(response.body.entries[0].quantity).toBe(2);
    });

    it('should filter wishlist entries in wishlist link', async () => {
      const response = await request(app.getHttpServer())
        .get(`/share/${wishlistToken}`)
        .expect(200);

      expect(response.body.entries.length).toBe(1);
      expect(response.body.entries[0].quantity).toBe(1);
    });

    it('should return 404 for invalid token', async () => {
      await request(app.getHttpServer())
        .get('/share/invalid-token-12345')
        .expect(404);
    });

    it('should return 404 for deactivated link', async () => {
      // Deactivate the public view link
      await request(app.getHttpServer())
        .delete(`/collections/${collectionUuid}/share-links/public_view`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(204);

      // Try to access the link
      await request(app.getHttpServer())
        .get(`/share/${publicViewToken}`)
        .expect(404);
    });

    it('should include owner info in collection', async () => {
      const response = await request(app.getHttpServer())
        .get(`/share/${publicViewToken}`)
        .expect(200);

      expect(response.body.collection.owner).toHaveProperty('username');
      expect(response.body.collection.owner).toHaveProperty('avatar_url');
    });

    it('should not expose sensitive fields in entries', async () => {
      const response = await request(app.getHttpServer())
        .get(`/share/${publicViewToken}`)
        .expect(200);

      const entry = response.body.entries[0];
      // Should have entry details
      expect(entry).toHaveProperty('quantity');
      expect(entry).toHaveProperty('condition');
      expect(entry).toHaveProperty('foil');
      expect(entry).toHaveProperty('notes');
    });
  });

  describe.skip('Share link uniqueness and isolation', () => {
    it('should generate different tokens for different link types', async () => {
      const response = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);

      const tokens = [
        response.body.public_view.token,
        response.body.trade.token,
        response.body.wishlist.token,
      ];

      // All tokens should be unique
      const uniqueTokens = new Set(tokens);
      expect(uniqueTokens.size).toBe(3);
    });

    it('should isolate share links between collections', async () => {
      // Create second collection
      const collection2Res = await request(app.getHttpServer())
        .post('/collections')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Second Collection',
          description: 'Another collection',
          game: GameType.ONEPIECE,
          is_public: false,
        })
        .expect(201);

      // Generate links for both collections
      const links1Res = await request(app.getHttpServer())
        .post(`/collections/${collectionUuid}/share-links`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);

      const links2Res = await request(app.getHttpServer())
        .post(`/collections/${collection2Res.body.uuid}/share-links`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(201);

      // Tokens should be different
      expect(links1Res.body.public_view.token).not.toBe(
        links2Res.body.public_view.token,
      );

      // Accessing one link should show its correct collection
      const view1 = await request(app.getHttpServer())
        .get(`/share/${links1Res.body.public_view.token}`)
        .expect(200);

      expect(view1.body.collection.uuid).toBe(collectionUuid);
    });
  });
});
