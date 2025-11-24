import { DataSource } from 'typeorm';
import { CardDefinition, GameType } from '../../src/cards/entities/card-definition.entity';

/**
 * Card seeder for E2E tests.
 * Provides reusable methods to seed test data for card-related tests.
 */
export class CardSeeder {
  constructor(private dataSource: DataSource) {}

  /**
   * Seed sample One Piece cards for testing.
   * Returns array of created card definitions.
   */
  async seedOnePieceCards(): Promise<CardDefinition[]> {
    const cardRepo = this.dataSource.getRepository(CardDefinition);

    const cards = [
      {
        externalId: 'op-001',
        game: GameType.ONEPIECE,
        setCode: 'OP01',
        setName: 'Romance Dawn',
        cardCode: 'OP01-001',
        name: 'Monkey D. Luffy',
        type: 'Character',
        subtype: 'Protagonist',
        color: 'Red',
        rarity: 'Rare',
        imageUrl: 'https://example.com/luffy.jpg',
      },
      {
        externalId: 'op-002',
        game: GameType.ONEPIECE,
        setCode: 'OP01',
        setName: 'Romance Dawn',
        cardCode: 'OP01-002',
        name: 'Roronoa Zoro',
        type: 'Character',
        subtype: 'Swordsman',
        color: 'Green',
        rarity: 'Rare',
        imageUrl: 'https://example.com/zoro.jpg',
      },
      {
        externalId: 'op-003',
        game: GameType.ONEPIECE,
        setCode: 'OP01',
        setName: 'Romance Dawn',
        cardCode: 'OP01-003',
        name: 'Nami',
        type: 'Character',
        subtype: 'Navigator',
        color: 'Blue',
        rarity: 'Uncommon',
        imageUrl: 'https://example.com/nami.jpg',
      },
      {
        externalId: 'op-004',
        game: GameType.ONEPIECE,
        setCode: 'OP01',
        setName: 'Romance Dawn',
        cardCode: 'OP01-004',
        name: 'Usopp',
        type: 'Character',
        subtype: 'Sniper',
        color: 'Yellow',
        rarity: 'Common',
        imageUrl: 'https://example.com/usopp.jpg',
      },
      {
        externalId: 'op-005',
        game: GameType.ONEPIECE,
        setCode: 'OP02',
        setName: 'Paramount War',
        cardCode: 'OP02-001',
        name: 'Gear 2nd Luffy',
        type: 'Character',
        subtype: 'Protagonist',
        color: 'Red',
        rarity: 'Super Rare',
        imageUrl: 'https://example.com/gear2.jpg',
      },
    ];

    const savedCards = await cardRepo.save(cards);
    return savedCards;
  }

  /**
   * Seed sample MTG cards for testing.
   * Returns array of created card definitions.
   */
  async seedMTGCards(): Promise<CardDefinition[]> {
    const cardRepo = this.dataSource.getRepository(CardDefinition);

    const cards = [
      {
        externalId: 'mtg-001',
        game: GameType.MTG,
        setCode: 'DOM',
        setName: 'Dominaria',
        cardCode: 'DOM-001',
        name: 'Lightning Bolt',
        type: 'Instant',
        subtype: null,
        color: 'Red',
        rarity: 'Common',
        imageUrl: 'https://example.com/lightning-bolt.jpg',
      },
      {
        externalId: 'mtg-002',
        game: GameType.MTG,
        setCode: 'DOM',
        setName: 'Dominaria',
        cardCode: 'DOM-002',
        name: 'Counter Spell',
        type: 'Instant',
        subtype: null,
        color: 'Blue',
        rarity: 'Common',
        imageUrl: 'https://example.com/counterspell.jpg',
      },
      {
        externalId: 'mtg-003',
        game: GameType.MTG,
        setCode: 'DOM',
        setName: 'Dominaria',
        cardCode: 'DOM-003',
        name: 'Dark Confidant',
        type: 'Creature',
        subtype: 'Human Wizard',
        color: 'Black',
        rarity: 'Rare',
        imageUrl: 'https://example.com/bob.jpg',
      },
    ];

    const savedCards = await cardRepo.save(cards);
    return savedCards;
  }

  /**
   * Seed a single card with custom properties.
   */
  async seedCard(cardData: Partial<CardDefinition>): Promise<CardDefinition> {
    const cardRepo = this.dataSource.getRepository(CardDefinition);

    const defaultCard: CardDefinition = {
      externalId: 'test-card',
      game: GameType.ONEPIECE,
      setCode: 'TEST',
      setName: 'Test Set',
      cardCode: 'TEST-001',
      name: 'Test Card',
      type: 'Character',
      subtype: null,
      color: 'Red',
      rarity: 'Common',
      imageUrl: 'https://example.com/test.jpg',
      ...cardData,
    } as CardDefinition;

    return cardRepo.save(defaultCard);
  }

  /**
   * Get or create a card. If card with externalId doesn't exist, creates it.
   */
  async getOrCreateCard(cardData: Partial<CardDefinition>): Promise<CardDefinition> {
    const cardRepo = this.dataSource.getRepository(CardDefinition);

    if (!cardData.externalId) {
      throw new Error('externalId is required for getOrCreateCard');
    }

    const existingCard = await cardRepo.findOne({
      where: { externalId: cardData.externalId },
    });

    if (existingCard) {
      return existingCard;
    }

    return this.seedCard(cardData);
  }
}
