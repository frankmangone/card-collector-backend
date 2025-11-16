import { Controller, Get, Query, BadRequestException } from '@nestjs/common';
import { CardsService } from './cards.service';
import { GameType } from './entities/card-definition.entity';

@Controller('cards')
export class CardsController {
  constructor(private cardsService: CardsService) {}

  @Get('search')
  async search(
    @Query('query') query: string,
    @Query('game') game: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    if (!query || !game) {
      throw new BadRequestException('query and game parameters are required');
    }

    // Validate game type
    if (!Object.values(GameType).includes(game as GameType)) {
      throw new BadRequestException(
        `Invalid game type. Must be one of: ${Object.values(GameType).join(', ')}`,
      );
    }

    const limitNum = Math.min(parseInt(limit || '20', 10), 100);
    const offsetNum = Math.max(parseInt(offset || '0', 10), 0);

    return this.cardsService.search(query, game as GameType, {
      limit: limitNum,
      offset: offsetNum,
    });
  }
}
