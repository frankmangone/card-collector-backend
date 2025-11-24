import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { CardDefinition, GameType } from './entities/card-definition.entity';
import { TCGPlayerApiService } from '../external-apis/tcgplayer/services/tcgplayer-api.service';

export interface SearchOptions {
  limit?: number;
  offset?: number;
}

@Injectable()
export class CardsService {
  constructor(
    @InjectRepository(CardDefinition)
    private cardsRepository: Repository<CardDefinition>,
    private tcgPlayerApiService: TCGPlayerApiService,
  ) {}

  async search(
    query: string,
    game: GameType,
    options: SearchOptions = {},
  ): Promise<{ data: Partial<CardDefinition>[]; total: number }> {
    const { limit = 20, offset = 0 } = options;

    try {
      // Fetch cards from TCGPlayer API
      const cards = await this.tcgPlayerApiService.searchCards(query, game);

      // Apply pagination to results
      const paginatedCards = cards.slice(offset, offset + limit);

      return {
        data: paginatedCards,
        total: cards.length,
      };
    } catch (error) {
      // If API fails, return empty results
      return { data: [], total: 0 };
    }
  }

  async findByCode(
    code: string,
    game: GameType,
  ): Promise<CardDefinition | null> {
    return this.cardsRepository.findOne({
      where: { game, cardCode: code },
    });
  }

  async findByName(
    name: string,
    game: GameType,
    options: SearchOptions = {},
  ): Promise<{ data: CardDefinition[]; total: number }> {
    const { limit = 20, offset = 0 } = options;

    const [data, total] = await this.cardsRepository.findAndCount({
      where: { game, name: ILike(`%${name}%`) },
      take: limit,
      skip: offset,
      order: { name: 'ASC' },
    });

    return { data, total };
  }

  async findByUuid(uuid: string): Promise<CardDefinition | null> {
    return this.cardsRepository.findOne({
      where: { uuid },
    });
  }

  async findByExternalId(externalId: string): Promise<CardDefinition | null> {
    return this.cardsRepository.findOne({
      where: { externalId: externalId },
    });
  }

  async create(cardData: Partial<CardDefinition>): Promise<CardDefinition> {
    const card = this.cardsRepository.create(cardData);
    return this.cardsRepository.save(card);
  }

  async upsert(
    externalId: string,
    game: GameType,
    cardData: Partial<CardDefinition>,
  ): Promise<CardDefinition> {
    const existing = await this.findByExternalId(externalId);

    if (existing) {
      Object.assign(existing, cardData);
      return this.cardsRepository.save(existing);
    }

    return this.create({ ...cardData, externalId: externalId, game });
  }

  async findBySet(
    game: GameType,
    setCode: string,
    options: SearchOptions = {},
  ): Promise<{ data: CardDefinition[]; total: number }> {
    const { limit = 100, offset = 0 } = options;

    const [data, total] = await this.cardsRepository.findAndCount({
      where: { game, setCode: setCode },
      take: limit,
      skip: offset,
      order: { cardCode: 'ASC' },
    });

    return { data, total };
  }
}
