import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { createTestApp } from '../setup';
import { DatabaseHelper } from '../database.helper';
import { CardSeeder } from '../seeders/card.seeder';
import { GameType } from '../../src/cards/entities/card-definition.entity';

// Load environment variables from .env file
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('Cards (e2e)', () => {
  let app: INestApplication;
  let dbHelper: DatabaseHelper;
  let cardSeeder: CardSeeder;
  let testDbName: string;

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

  describe('GET /cards/search', () => {
    beforeEach(async () => {
      await dbHelper.clearDatabase();
    });

    describe('Search by card name', () => {
      it('should search One Piece cards by name', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'Luffy',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('total');
        expect(Array.isArray(response.body.data)).toBe(true);
        expect(response.body.data.length).toBeGreaterThan(0);
        expect(response.body.data[0]).toHaveProperty('name');
        expect(response.body.data[0]).toHaveProperty('card_code');
        expect(response.body.data[0]).toHaveProperty('set_code');
        expect(response.body.data[0]).toHaveProperty('image_url');
        expect(response.body.data[0].name).toContain('Luffy');
      });

      it('should search MTG cards by name', async () => {
        await cardSeeder.seedMTGCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'Lightning',
            game: GameType.MTG,
          })
          .expect(200);

        expect(response.body.data.length).toBeGreaterThan(0);
        expect(response.body.data[0].name).toContain('Lightning');
        expect(response.body.data[0].game).toBe(GameType.MTG);
      });

      it('should return empty array when no cards match', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'NonexistentCard',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        expect(response.body.data).toEqual([]);
        expect(response.body.total).toBe(0);
      });

      it('should be case-insensitive', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'luffy',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        expect(response.body.data.length).toBeGreaterThan(0);
        expect(response.body.data[0].name.toLowerCase()).toContain('luffy');
      });

      it('should search by partial name', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'Ro',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        expect(response.body.data.length).toBeGreaterThan(0);
        // Should match "Roronoa Zoro"
        const hasZoro = response.body.data.some((card: any) =>
          card.name.includes('Roronoa'),
        );
        expect(hasZoro).toBe(true);
      });
    });

    describe('Search by card code', () => {
      it('should search by exact card code', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'OP01-001',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        expect(response.body.data.length).toBe(1);
        expect(response.body.data[0].card_code).toBe('OP01-001');
        expect(response.body.data[0].name).toBe('Monkey D. Luffy');
      });

      it('should search by partial card code', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'OP01',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        expect(response.body.data.length).toBeGreaterThan(1);
        expect(response.body.data.every((card: any) => card.card_code.includes('OP01'))).toBe(
          true,
        );
      });

      it('should match MTG card codes', async () => {
        await cardSeeder.seedMTGCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'DOM',
            game: GameType.MTG,
          })
          .expect(200);

        expect(response.body.data.length).toBeGreaterThan(0);
        expect(response.body.data.every((card: any) => card.set_code === 'DOM')).toBe(true);
      });
    });

    describe('Pagination', () => {
      it('should respect limit parameter', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'OP',
            game: GameType.ONEPIECE,
            limit: '2',
          })
          .expect(200);

        expect(response.body.data.length).toBeLessThanOrEqual(2);
        expect(response.body.total).toBeGreaterThanOrEqual(2);
      });

      it('should cap limit at 100', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'OP',
            game: GameType.ONEPIECE,
            limit: '500',
          })
          .expect(200);

        expect(response.body.data.length).toBeLessThanOrEqual(100);
      });

      it('should respect offset parameter', async () => {
        await cardSeeder.seedOnePieceCards();

        const responseNoOffset = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'OP',
            game: GameType.ONEPIECE,
            limit: '1',
            offset: '0',
          })
          .expect(200);

        const responseWithOffset = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'OP',
            game: GameType.ONEPIECE,
            limit: '1',
            offset: '1',
          })
          .expect(200);

        expect(responseNoOffset.body.data[0].id).not.toEqual(
          responseWithOffset.body.data[0].id,
        );
      });

      it('should default to limit 20 and offset 0', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'OP',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        expect(response.body.data.length).toBeLessThanOrEqual(20);
      });

      it('should clamp negative offset to 0', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'OP',
            game: GameType.ONEPIECE,
            offset: '-5',
          })
          .expect(200);

        // Should work without error and return first page
        expect(Array.isArray(response.body.data)).toBe(true);
      });
    });

    describe('Game type validation', () => {
      it('should require game parameter', async () => {
        await cardSeeder.seedOnePieceCards();

        await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'Luffy',
          })
          .expect(400);
      });

      it('should require query parameter', async () => {
        await cardSeeder.seedOnePieceCards();

        await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            game: GameType.ONEPIECE,
          })
          .expect(400);
      });

      it('should reject invalid game type', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'test',
            game: 'invalid_game',
          })
          .expect(400);

        expect(response.body.message).toContain('Invalid game type');
      });

      it('should accept both game types', async () => {
        await cardSeeder.seedOnePieceCards();
        await cardSeeder.seedMTGCards();

        for (const game of Object.values(GameType)) {
          const response = await request(app.getHttpServer())
            .get('/cards/search')
            .query({
              query: 'test',
              game: game,
            })
            .expect(200);

          expect(response.body).toHaveProperty('data');
          expect(response.body).toHaveProperty('total');
        }
      });
    });

    describe('Response format', () => {
      it('should return properly formatted card objects', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'Luffy',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        const card = response.body.data[0];
        expect(card).toHaveProperty('id');
        expect(typeof card.id).toBe('number');
        expect(card).toHaveProperty('uuid');
        expect(typeof card.uuid).toBe('string');
        expect(card.uuid).toMatch(
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
        );
        expect(card).toHaveProperty('name');
        expect(typeof card.name).toBe('string');
        expect(card).toHaveProperty('card_code');
        expect(card).toHaveProperty('set_code');
        expect(card).toHaveProperty('set_name');
        expect(card).toHaveProperty('type');
        expect(card).toHaveProperty('image_url');
        expect(card).toHaveProperty('game');
      });

      it('should return total count', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'OP01',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        expect(response.body.total).toBe(4);
        expect(response.body.data.length).toBeLessThanOrEqual(response.body.total);
      });
    });

    describe('Game isolation', () => {
      it('should not return One Piece cards when searching MTG', async () => {
        await cardSeeder.seedOnePieceCards();
        await cardSeeder.seedMTGCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'Luffy',
            game: GameType.MTG,
          })
          .expect(200);

        expect(response.body.data).toEqual([]);
        expect(response.body.total).toBe(0);
      });

      it('should not return MTG cards when searching One Piece', async () => {
        await cardSeeder.seedOnePieceCards();
        await cardSeeder.seedMTGCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'Lightning',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        expect(response.body.data).toEqual([]);
        expect(response.body.total).toBe(0);
      });
    });

    describe('Search across multiple cards', () => {
      it('should return multiple matching cards', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'OP01',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        expect(response.body.data.length).toBeGreaterThan(1);
        expect(response.body.total).toBeGreaterThan(1);
      });

      it('should order results by card code', async () => {
        await cardSeeder.seedOnePieceCards();

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'OP',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        const codes = response.body.data.map((card: any) => card.card_code);
        const sortedCodes = [...codes].sort();
        expect(codes).toEqual(sortedCodes);
      });
    });

    describe('Custom card search', () => {
      it('should find card by custom attributes', async () => {
        await cardSeeder.seedCard({
          external_id: 'custom-001',
          game: GameType.ONEPIECE,
          set_code: 'CUSTOM',
          set_name: 'Custom Set',
          card_code: 'CUSTOM-001',
          name: 'Custom Card Name',
          type: 'Special',
          color: 'Purple',
          rarity: 'Legendary',
          image_url: 'https://example.com/custom.jpg',
        });

        const response = await request(app.getHttpServer())
          .get('/cards/search')
          .query({
            query: 'Custom Card',
            game: GameType.ONEPIECE,
          })
          .expect(200);

        expect(response.body.data.length).toBeGreaterThan(0);
        expect(response.body.data[0].name).toBe('Custom Card Name');
      });
    });
  });
});
