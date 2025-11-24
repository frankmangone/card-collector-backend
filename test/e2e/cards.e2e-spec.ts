import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { createTestApp } from '../setup';
import { DatabaseHelper } from '../database.helper';
import { GameType } from '../../src/cards/entities/card-definition.entity';
import { TCGPlayerApiService } from '../../src/external-apis/tcgplayer/services/tcgplayer-api.service';
import { CardDefinition } from '../../src/cards/entities/card-definition.entity';

// Load environment variables from .env file
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('Cards (e2e)', () => {
  let app: INestApplication;
  let dbHelper: DatabaseHelper;
  let testDbName: string;
  let tcgPlayerApiService: TCGPlayerApiService;

  beforeAll(
    async () => {
      // Create and initialize ephemeral database
      dbHelper = new DatabaseHelper();
      await dbHelper.initialize();
      testDbName = dbHelper.getTestDbName();

      // Create the test app with the test database
      app = await createTestApp(testDbName);

      // Get the TCGPlayer service
      tcgPlayerApiService = app.get(TCGPlayerApiService);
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
    it('should search cards via TCGPlayer API', async () => {
      // Mock TCGPlayer API service
      const mockCards: Partial<CardDefinition>[] = [
        {
          externalId: 'tcgplayer_12345',
          game: GameType.ONEPIECE,
          name: 'Monkey D. Luffy',
          cardCode: 'OP01-001',
          setCode: 'OP01',
          setName: 'Romance Dawn',
          type: 'Character',
          color: 'Red',
          rarity: 'Rare',
          imageUrl: 'https://tcgcdn.net/img/products/12345/',
        },
        {
          externalId: 'tcgplayer_12346',
          game: GameType.ONEPIECE,
          name: 'Gear 2nd Luffy',
          cardCode: 'OP02-001',
          setCode: 'OP02',
          setName: 'Paramount War',
          type: 'Character',
          color: 'Red',
          rarity: 'Super Rare',
          imageUrl: 'https://tcgcdn.net/img/products/12346/',
        },
      ];

      jest.spyOn(tcgPlayerApiService, 'searchCards').mockResolvedValue(mockCards);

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
      expect(response.body.data.length).toBe(2);
      expect(response.body.total).toBe(2);

      // Validate response structure
      const card = response.body.data[0];
      expect(card).toHaveProperty('name');
      expect(card).toHaveProperty('cardCode');
      expect(card).toHaveProperty('setCode');
      expect(card).toHaveProperty('setName');
      expect(card).toHaveProperty('type');
      expect(card).toHaveProperty('imageUrl');
      expect(card).toHaveProperty('game');

      // Validate content
      expect(card.name).toContain('Luffy');
      expect(card.game).toBe(GameType.ONEPIECE);
    });

    it('should return empty array when API returns no results', async () => {
      jest.spyOn(tcgPlayerApiService, 'searchCards').mockResolvedValue([]);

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

    it('should handle API errors gracefully', async () => {
      jest.spyOn(tcgPlayerApiService, 'searchCards').mockRejectedValue(
        new Error('API Error'),
      );

      const response = await request(app.getHttpServer())
        .get('/cards/search')
        .query({
          query: 'test',
          game: GameType.ONEPIECE,
        })
        .expect(200);

      expect(response.body.data).toEqual([]);
      expect(response.body.total).toBe(0);
    });

    it('should apply pagination correctly', async () => {
      // Create mock with 5 cards
      const mockCards: Partial<CardDefinition>[] = Array.from({ length: 5 }, (_, i) => ({
        externalId: `tcgplayer_${i}`,
        game: GameType.ONEPIECE,
        name: `Card ${i + 1}`,
        cardCode: `OP01-00${i + 1}`,
        setCode: 'OP01',
        setName: 'Romance Dawn',
        type: 'Character',
        imageUrl: `https://tcgcdn.net/img/products/${i}/`,
      }));

      jest.spyOn(tcgPlayerApiService, 'searchCards').mockResolvedValue(mockCards);

      // Test limit
      const response1 = await request(app.getHttpServer())
        .get('/cards/search')
        .query({
          query: 'Card',
          game: GameType.ONEPIECE,
          limit: 2,
        })
        .expect(200);

      expect(response1.body.data.length).toBe(2);
      expect(response1.body.total).toBe(5);

      // Test offset
      const response2 = await request(app.getHttpServer())
        .get('/cards/search')
        .query({
          query: 'Card',
          game: GameType.ONEPIECE,
          limit: 2,
          offset: 2,
        })
        .expect(200);

      expect(response2.body.data.length).toBe(2);
      expect(response2.body.data[0].name).toBe('Card 3');
    });

    it('should require game parameter', async () => {
      await request(app.getHttpServer())
        .get('/cards/search')
        .query({
          query: 'Luffy',
        })
        .expect(400);
    });

    it('should require query parameter', async () => {
      await request(app.getHttpServer())
        .get('/cards/search')
        .query({
          game: GameType.ONEPIECE,
        })
        .expect(400);
    });

    it('should reject invalid game type', async () => {
      const response = await request(app.getHttpServer())
        .get('/cards/search')
        .query({
          query: 'test',
          game: 'invalid_game',
        })
        .expect(400);

      expect(response.body.message).toContain('Invalid game type');
    });

    it('should work with different game types', async () => {
      const mockMTGCards: Partial<CardDefinition>[] = [
        {
          externalId: 'tcgplayer_99999',
          game: GameType.MTG,
          name: 'Lightning Bolt',
          cardCode: 'DOM-001',
          setCode: 'DOM',
          setName: 'Dominaria',
          type: 'Instant',
          color: 'Red',
          imageUrl: 'https://tcgcdn.net/img/products/99999/',
        },
      ];

      jest.spyOn(tcgPlayerApiService, 'searchCards').mockResolvedValue(mockMTGCards);

      const response = await request(app.getHttpServer())
        .get('/cards/search')
        .query({
          query: 'Lightning',
          game: GameType.MTG,
        })
        .expect(200);

      expect(response.body.data[0].game).toBe(GameType.MTG);
      expect(response.body.data[0].name).toBe('Lightning Bolt');
    });
  });
});
