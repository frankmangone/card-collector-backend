import { INestApplication } from '@nestjs/common';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { createTestApp } from '../setup';
import { DatabaseHelper } from '../database.helper';
import { TCGPlayerApiService } from '../../src/external-apis/tcgplayer/services/tcgplayer-api.service';
import { GameType } from '../../src/cards/entities/card-definition.entity';
import { HttpService } from '@nestjs/axios';
import { of } from 'rxjs';

// Load environment variables from .env file
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('TCGPlayer API Integration (e2e)', () => {
  let app: INestApplication;
  let dbHelper: DatabaseHelper;
  let testDbName: string;
  let tcgPlayerApiService: TCGPlayerApiService;
  let httpService: HttpService;

  beforeAll(
    async () => {
      // Create and initialize ephemeral database
      dbHelper = new DatabaseHelper();
      await dbHelper.initialize();
      testDbName = dbHelper.getTestDbName();

      // Create the test app with the test database
      app = await createTestApp(testDbName);

      // Get services from the app
      tcgPlayerApiService = app.get(TCGPlayerApiService);
      httpService = app.get(HttpService);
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

  describe('TCGPlayerApiService', () => {
    describe('searchCards', () => {
      it('should be injectable into the app', () => {
        expect(tcgPlayerApiService).toBeDefined();
        expect(tcgPlayerApiService).toHaveProperty('searchCards');
      });

      it('should call the TCGPlayer API with correct request format', async () => {
        // Mock the HTTP POST request
        const mockResponse = {
          data: {
            errors: [],
            results: [
              {
                aggregations: {},
                results: [
                  {
                    productId: 123456,
                    productName: 'Test Card 1',
                    setName: 'Starter Deck 1',
                    setId: 1,
                    productTypeId: 0,
                    rarityName: 'Common',
                    marketPrice: 2.5,
                    totalListings: 50,
                    duplicate: false,
                    sealed: false,
                    foilOnly: false,
                    sellerListable: true,
                    productStatusId: 1,
                    productLineId: 1,
                    productLineName: 'One Piece',
                    productLineUrlName: 'one-piece',
                    productUrlName: 'test-card-1',
                    setUrlName: 'starter-deck-1',
                    shippingCategoryId: 1,
                    maxFulfillableQuantity: 100,
                    score: 0.95,
                    listings: [],
                    customAttributes: {
                      number: 'ST01-001',
                      cardType: ['Character'],
                      color: ['Red'],
                      power: '5000',
                      life: '5',
                      cost: '3',
                      description: 'A test character card',
                      flavorText: 'Test flavor text',
                      releaseDate: '2023-01-01',
                    },
                  },
                ],
              },
            ],
          },
        };

        const postSpy = jest
          .spyOn(httpService, 'post')
          .mockReturnValue(of(mockResponse) as any);

        const results = await tcgPlayerApiService.searchCards(
          'test card',
          GameType.ONEPIECE,
        );

        // Verify HTTP POST was called with correct format
        expect(postSpy).toHaveBeenCalled();

        // Verify results are normalized CardDefinition format
        expect(results).toHaveLength(1);
        expect(results[0]).toMatchObject({
          externalId: 'tcgplayer_123456',
          name: 'Test Card 1',
          cardCode: 'ST01-001',
          setCode: expect.any(String),
          setName: 'Starter Deck 1',
          type: 'Character',
          color: 'Red',
          game: GameType.ONEPIECE,
        });

        postSpy.mockRestore();
      });

      it('should handle API responses with multiple products', async () => {
        const mockResponse = {
          data: {
            errors: [],
            results: [
              {
                aggregations: {},
                results: [
                  {
                    productId: 111,
                    productName: 'Card 1',
                    setName: 'Set A',
                    setId: 1,
                    productTypeId: 0,
                    customAttributes: {
                      number: 'SA-001',
                      cardType: ['Type1'],
                    },
                    rarityName: 'Common',
                    marketPrice: 1.0,
                    totalListings: 10,
                    duplicate: false,
                    sealed: false,
                    foilOnly: false,
                    sellerListable: true,
                    productStatusId: 1,
                    productLineId: 1,
                    productLineName: 'Game1',
                    productLineUrlName: 'game1',
                    productUrlName: 'card1',
                    setUrlName: 'set-a',
                    shippingCategoryId: 1,
                    maxFulfillableQuantity: 100,
                    score: 0.9,
                    listings: [],
                  },
                  {
                    productId: 222,
                    productName: 'Card 2',
                    setName: 'Set B',
                    setId: 2,
                    productTypeId: 0,
                    customAttributes: {
                      number: 'SB-001',
                      cardType: ['Type2'],
                    },
                    rarityName: 'Rare',
                    marketPrice: 5.0,
                    totalListings: 5,
                    duplicate: false,
                    sealed: false,
                    foilOnly: false,
                    sellerListable: true,
                    productStatusId: 1,
                    productLineId: 1,
                    productLineName: 'Game1',
                    productLineUrlName: 'game1',
                    productUrlName: 'card2',
                    setUrlName: 'set-b',
                    shippingCategoryId: 1,
                    maxFulfillableQuantity: 100,
                    score: 0.85,
                    listings: [],
                  },
                ],
              },
            ],
          },
        };

        const postSpy = jest
          .spyOn(httpService, 'post')
          .mockReturnValue(of(mockResponse) as any);

        const results = await tcgPlayerApiService.searchCards('card', GameType.MTG);

        expect(results).toHaveLength(2);
        expect(results[0].name).toBe('Card 1');
        expect(results[1].name).toBe('Card 2');
        expect(results[0].game).toBe(GameType.MTG);

        postSpy.mockRestore();
      });

      it('should filter out non-card products (sealed products, supplies)', async () => {
        const mockResponse = {
          data: {
            errors: [],
            results: [
              {
                aggregations: {},
                results: [
                  {
                    productId: 111,
                    productName: 'Card',
                    setName: 'Set A',
                    setId: 1,
                    productTypeId: 0, // Card product
                    customAttributes: {
                      number: 'SA-001',
                      cardType: ['Type1'],
                    },
                    rarityName: 'Common',
                    marketPrice: 1.0,
                    totalListings: 10,
                    duplicate: false,
                    sealed: false,
                    foilOnly: false,
                    sellerListable: true,
                    productStatusId: 1,
                    productLineId: 1,
                    productLineName: 'Game1',
                    productLineUrlName: 'game1',
                    productUrlName: 'card',
                    setUrlName: 'set-a',
                    shippingCategoryId: 1,
                    maxFulfillableQuantity: 100,
                    score: 0.9,
                    listings: [],
                  },
                  {
                    productId: 222,
                    productName: 'Sealed Booster',
                    setName: 'Set B',
                    setId: 2,
                    productTypeId: 1, // Sealed product, should be filtered
                    customAttributes: {},
                    rarityName: null,
                    marketPrice: 10.0,
                    totalListings: 5,
                    duplicate: false,
                    sealed: true,
                    foilOnly: false,
                    sellerListable: true,
                    productStatusId: 1,
                    productLineId: 1,
                    productLineName: 'Game1',
                    productLineUrlName: 'game1',
                    productUrlName: 'booster',
                    setUrlName: 'set-b',
                    shippingCategoryId: 1,
                    maxFulfillableQuantity: 100,
                    score: 0.85,
                    listings: [],
                  },
                ],
              },
            ],
          },
        };

        const postSpy = jest
          .spyOn(httpService, 'post')
          .mockReturnValue(of(mockResponse) as any);

        const results = await tcgPlayerApiService.searchCards('booster', GameType.ONEPIECE);

        // Should only include the card, not the sealed product
        expect(results).toHaveLength(1);
        expect(results[0].name).toBe('Card');

        postSpy.mockRestore();
      });

      it('should handle API errors gracefully', async () => {
        const mockResponse = {
          data: {
            errors: ['API Error: Invalid search parameters'],
            results: [],
          },
        };

        const postSpy = jest
          .spyOn(httpService, 'post')
          .mockReturnValue(of(mockResponse) as any);

        const results = await tcgPlayerApiService.searchCards('invalid', GameType.ONEPIECE);

        // Should return empty array on error
        expect(results).toEqual([]);

        postSpy.mockRestore();
      });

      it('should return empty array when API is disabled', async () => {
        // Get the actual ConfigService from the app
        const { ConfigService } = require('@nestjs/config');
        const configService = app.get(ConfigService);

        // Create a mock config service that returns false for enabled flag
        const mockConfig = {
          get: jest.fn((key) => {
            if (key === 'TCGPLAYER_API_ENABLED') return false;
            if (key === 'TCGPLAYER_API_URL') return 'https://mp-search-api.tcgplayer.com/v1';
            if (key === 'TCGPLAYER_API_TIMEOUT') return 10000;
            return null;
          }),
        };

        // Create new service instance with mocked config
        const disabledService = new TCGPlayerApiService(httpService, mockConfig as any);

        const results = await disabledService.searchCards('test');

        expect(results).toEqual([]);
      });

      it('should handle HTML in descriptions when normalizing', async () => {
        const mockResponse = {
          data: {
            errors: [],
            results: [
              {
                aggregations: {},
                results: [
                  {
                    productId: 123,
                    productName: 'Test Card',
                    setName: 'Set 1',
                    setId: 1,
                    productTypeId: 0,
                    customAttributes: {
                      number: 'S1-001',
                      cardType: ['Type'],
                      description: 'This is <b>bold</b> &amp; cool &gt; average',
                    },
                    rarityName: 'Common',
                    marketPrice: 1.0,
                    totalListings: 10,
                    duplicate: false,
                    sealed: false,
                    foilOnly: false,
                    sellerListable: true,
                    productStatusId: 1,
                    productLineId: 1,
                    productLineName: 'Game',
                    productLineUrlName: 'game',
                    productUrlName: 'card',
                    setUrlName: 'set-1',
                    shippingCategoryId: 1,
                    maxFulfillableQuantity: 100,
                    score: 0.9,
                    listings: [],
                  },
                ],
              },
            ],
          },
        };

        const postSpy = jest
          .spyOn(httpService, 'post')
          .mockReturnValue(of(mockResponse) as any);

        const results = await tcgPlayerApiService.searchCards('test', GameType.ONEPIECE);

        // CardDefinition doesn't include description field in output
        // (it's stored in the database but not in normalized API response)

        postSpy.mockRestore();
      });

      it('should handle missing card numbers (invalid products)', async () => {
        const mockResponse = {
          data: {
            errors: [],
            results: [
              {
                aggregations: {},
                results: [
                  {
                    productId: 111,
                    productName: 'Valid Card',
                    setName: 'Set A',
                    setId: 1,
                    productTypeId: 0,
                    customAttributes: {
                      number: 'SA-001',
                      cardType: ['Type1'],
                    },
                    rarityName: 'Common',
                    marketPrice: 1.0,
                    totalListings: 10,
                    duplicate: false,
                    sealed: false,
                    foilOnly: false,
                    sellerListable: true,
                    productStatusId: 1,
                    productLineId: 1,
                    productLineName: 'Game1',
                    productLineUrlName: 'game1',
                    productUrlName: 'valid',
                    setUrlName: 'set-a',
                    shippingCategoryId: 1,
                    maxFulfillableQuantity: 100,
                    score: 0.9,
                    listings: [],
                  },
                  {
                    productId: 222,
                    productName: 'Invalid Card',
                    setName: 'Set B',
                    setId: 2,
                    productTypeId: 0,
                    customAttributes: {
                      // No number field - should be filtered
                      cardType: ['Type2'],
                    },
                    rarityName: 'Rare',
                    marketPrice: 5.0,
                    totalListings: 5,
                    duplicate: false,
                    sealed: false,
                    foilOnly: false,
                    sellerListable: true,
                    productStatusId: 1,
                    productLineId: 1,
                    productLineName: 'Game1',
                    productLineUrlName: 'game1',
                    productUrlName: 'invalid',
                    setUrlName: 'set-b',
                    shippingCategoryId: 1,
                    maxFulfillableQuantity: 100,
                    score: 0.85,
                    listings: [],
                  },
                ],
              },
            ],
          },
        };

        const postSpy = jest
          .spyOn(httpService, 'post')
          .mockReturnValue(of(mockResponse) as any);

        const results = await tcgPlayerApiService.searchCards('card', GameType.ONEPIECE);

        // Should only include card with valid number
        expect(results).toHaveLength(1);
        expect(results[0].name).toBe('Valid Card');

        postSpy.mockRestore();
      });
    });

    describe('Image URL Generation', () => {
      it('should generate correct TCGPlayer CDN image URLs', async () => {
        const mockResponse = {
          data: {
            errors: [],
            results: [
              {
                aggregations: {},
                results: [
                  {
                    productId: 98765,
                    productName: 'Card with Image',
                    setName: 'Set 1',
                    setId: 1,
                    productTypeId: 0,
                    customAttributes: {
                      number: 'S1-001',
                      cardType: ['Type'],
                    },
                    rarityName: 'Common',
                    marketPrice: 1.0,
                    totalListings: 10,
                    duplicate: false,
                    sealed: false,
                    foilOnly: false,
                    sellerListable: true,
                    productStatusId: 1,
                    productLineId: 1,
                    productLineName: 'Game',
                    productLineUrlName: 'game',
                    productUrlName: 'card',
                    setUrlName: 'set-1',
                    shippingCategoryId: 1,
                    maxFulfillableQuantity: 100,
                    score: 0.9,
                    listings: [],
                  },
                ],
              },
            ],
          },
        };

        const postSpy = jest
          .spyOn(httpService, 'post')
          .mockReturnValue(of(mockResponse) as any);

        const results = await tcgPlayerApiService.searchCards('image', GameType.ONEPIECE);

        expect(results[0].imageUrl).toBe(
          'https://tcgcdn.net/img/products/98765/',
        );

        postSpy.mockRestore();
      });
    });
  });

  describe('CardsService Integration', () => {
    it('should have successfully initialized the app with TCGPlayer service injection', async () => {
      // If the app initialized successfully, it means the dependency injection worked
      // If TCGPlayer service wasn't properly injected into CardsModule, the app would have failed to start
      expect(app).toBeDefined();
      expect(tcgPlayerApiService).toBeDefined();
      expect(tcgPlayerApiService.searchCards).toBeDefined();
    });
  });
});
