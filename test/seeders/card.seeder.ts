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
        external_id: 'op-001',
        game: GameType.ONEPIECE,
        set_code: 'OP01',
        set_name: 'Romance Dawn',
        card_code: 'OP01-001',
        name: 'Monkey D. Luffy',
        type: 'Character',
        subtype: 'Protagonist',
        color: 'Red',
        rarity: 'Rare',
        image_url: 'https://example.com/luffy.jpg',
      },
      {
        external_id: 'op-002',
        game: GameType.ONEPIECE,
        set_code: 'OP01',
        set_name: 'Romance Dawn',
        card_code: 'OP01-002',
        name: 'Roronoa Zoro',
        type: 'Character',
        subtype: 'Swordsman',
        color: 'Green',
        rarity: 'Rare',
        image_url: 'https://example.com/zoro.jpg',
      },
      {
        external_id: 'op-003',
        game: GameType.ONEPIECE,
        set_code: 'OP01',
        set_name: 'Romance Dawn',
        card_code: 'OP01-003',
        name: 'Nami',
        type: 'Character',
        subtype: 'Navigator',
        color: 'Blue',
        rarity: 'Uncommon',
        image_url: 'https://example.com/nami.jpg',
      },
      {
        external_id: 'op-004',
        game: GameType.ONEPIECE,
        set_code: 'OP01',
        set_name: 'Romance Dawn',
        card_code: 'OP01-004',
        name: 'Usopp',
        type: 'Character',
        subtype: 'Sniper',
        color: 'Yellow',
        rarity: 'Common',
        image_url: 'https://example.com/usopp.jpg',
      },
      {
        external_id: 'op-005',
        game: GameType.ONEPIECE,
        set_code: 'OP02',
        set_name: 'Paramount War',
        card_code: 'OP02-001',
        name: 'Gear 2nd Luffy',
        type: 'Character',
        subtype: 'Protagonist',
        color: 'Red',
        rarity: 'Super Rare',
        image_url: 'https://example.com/gear2.jpg',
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
        external_id: 'mtg-001',
        game: GameType.MTG,
        set_code: 'DOM',
        set_name: 'Dominaria',
        card_code: 'DOM-001',
        name: 'Lightning Bolt',
        type: 'Instant',
        subtype: null,
        color: 'Red',
        rarity: 'Common',
        image_url: 'https://example.com/lightning-bolt.jpg',
      },
      {
        external_id: 'mtg-002',
        game: GameType.MTG,
        set_code: 'DOM',
        set_name: 'Dominaria',
        card_code: 'DOM-002',
        name: 'Counter Spell',
        type: 'Instant',
        subtype: null,
        color: 'Blue',
        rarity: 'Common',
        image_url: 'https://example.com/counterspell.jpg',
      },
      {
        external_id: 'mtg-003',
        game: GameType.MTG,
        set_code: 'DOM',
        set_name: 'Dominaria',
        card_code: 'DOM-003',
        name: 'Dark Confidant',
        type: 'Creature',
        subtype: 'Human Wizard',
        color: 'Black',
        rarity: 'Rare',
        image_url: 'https://example.com/bob.jpg',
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
      external_id: 'test-card',
      game: GameType.ONEPIECE,
      set_code: 'TEST',
      set_name: 'Test Set',
      card_code: 'TEST-001',
      name: 'Test Card',
      type: 'Character',
      subtype: null,
      color: 'Red',
      rarity: 'Common',
      image_url: 'https://example.com/test.jpg',
      ...cardData,
    } as CardDefinition;

    return cardRepo.save(defaultCard);
  }

  /**
   * Get or create a card. If card with external_id doesn't exist, creates it.
   */
  async getOrCreateCard(cardData: Partial<CardDefinition>): Promise<CardDefinition> {
    const cardRepo = this.dataSource.getRepository(CardDefinition);

    if (!cardData.external_id) {
      throw new Error('external_id is required for getOrCreateCard');
    }

    const existingCard = await cardRepo.findOne({
      where: { external_id: cardData.external_id },
    });

    if (existingCard) {
      return existingCard;
    }

    return this.seedCard(cardData);
  }
}
