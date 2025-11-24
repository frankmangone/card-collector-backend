import { Controller, Get, Query, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { CardsService } from './cards.service';
import { GameType } from './entities/card-definition.entity';

@ApiTags('Cards')
@Controller('cards')
export class CardsController {
  constructor(private cardsService: CardsService) {}

  @Get('search')
  @ApiOperation({
    summary: 'Search cards',
    description: 'Search cards by name or card code. Results are paginated.',
  })
  @ApiQuery({
    name: 'query',
    required: true,
    description: 'Search query (card code or name, case-insensitive)',
    example: 'Luffy',
  })
  @ApiQuery({
    name: 'game',
    required: true,
    description: `Game type (${Object.values(GameType).join(', ')})`,
    example: 'onepiece',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Number of results per page (max 100)',
    example: '20',
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    description: 'Pagination offset',
    example: '0',
  })
  @ApiResponse({
    status: 200,
    description: 'Cards found',
    schema: {
      properties: {
        data: {
          type: 'array',
          items: {
            properties: {
              id: { type: 'number' },
              uuid: { type: 'string' },
              name: { type: 'string' },
              card_code: { type: 'string' },
              set_code: { type: 'string' },
              set_name: { type: 'string' },
              type: { type: 'string' },
              image_url: { type: 'string' },
              game: { type: 'string' },
            },
          },
        },
        total: { type: 'number' },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Missing required parameters or invalid game type' })
  async search(
    @Query('query') query: string,
    @Query('game') game: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    if (!query) {
      throw new BadRequestException('query parameter is required');
    }

    if (!game) {
      throw new BadRequestException('game parameter is required');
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
