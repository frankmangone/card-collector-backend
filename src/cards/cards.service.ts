import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { CardDefinition, GameType } from './entities/card-definition.entity';

export interface SearchOptions {
  limit?: number;
  offset?: number;
}

@Injectable()
export class CardsService {
  constructor(
    @InjectRepository(CardDefinition)
    private cardsRepository: Repository<CardDefinition>,
  ) {}

  async search(
    query: string,
    game: GameType,
    options: SearchOptions = {},
  ): Promise<{ data: CardDefinition[]; total: number }> {
    const { limit = 20, offset = 0 } = options;

    // Search by both code and name
    const [data, total] = await this.cardsRepository.findAndCount({
      where: [
        { game, card_code: ILike(`%${query}%`) },
        { game, name: ILike(`%${query}%`) },
      ],
      take: limit,
      skip: offset,
      order: { card_code: 'ASC' },
    });

    return { data, total };
  }

  async findByCode(
    code: string,
    game: GameType,
  ): Promise<CardDefinition | null> {
    return this.cardsRepository.findOne({
      where: { game, card_code: code },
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
      where: { external_id: externalId },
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

    return this.create({ ...cardData, external_id: externalId, game });
  }

  async findBySet(
    game: GameType,
    setCode: string,
    options: SearchOptions = {},
  ): Promise<{ data: CardDefinition[]; total: number }> {
    const { limit = 100, offset = 0 } = options;

    const [data, total] = await this.cardsRepository.findAndCount({
      where: { game, set_code: setCode },
      take: limit,
      skip: offset,
      order: { card_code: 'ASC' },
    });

    return { data, total };
  }
}
