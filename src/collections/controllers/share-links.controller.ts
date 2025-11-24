import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { User } from '../../users/entities/user.entity';
import { CollectionsService } from '../services/collections.service';
import { ShareLinksService } from '../services/share-links.service';
import { ShareLinkType } from '../entities/share-link.entity';

@ApiTags('Share Links')
@Controller()
export class ShareLinksController {
  constructor(
    private collectionsService: CollectionsService,
    private shareLinksService: ShareLinksService,
  ) {}

  @Post('collections/:uuid/share-links')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access_token')
  @HttpCode(HttpStatus.CREATED)
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiQuery({
    name: 'type',
    required: false,
    description: 'Specific link type (public_view, trade, wishlist). Omit to get all.',
  })
  @ApiOperation({
    summary: 'Generate share links',
    description: 'Create or retrieve share links for the collection (owner only)',
  })
  @ApiResponse({ status: 201, description: 'Share links generated' })
  @ApiResponse({ status: 403, description: 'Only owner can create share links' })
  async generateShareLinks(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
    @Query('type') type?: ShareLinkType,
  ) {
    // If type is specified, return only that link; otherwise return all
    if (type) {
      return this.shareLinksService.generateOrGetLink(uuid, user.id, type);
    }

    // Generate all three link types
    const links = await Promise.all([
      this.shareLinksService.generateOrGetLink(uuid, user.id, ShareLinkType.PUBLIC_VIEW),
      this.shareLinksService.generateOrGetLink(uuid, user.id, ShareLinkType.TRADE),
      this.shareLinksService.generateOrGetLink(uuid, user.id, ShareLinkType.WISHLIST),
    ]);

    return {
      public_view: links[0],
      trade: links[1],
      wishlist: links[2],
    };
  }

  @Delete('collections/:uuid/share-links/:type')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access_token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiParam({ name: 'type', description: 'Link type to deactivate' })
  @ApiOperation({
    summary: 'Deactivate share link',
    description: 'Deactivate a share link (owner only)',
  })
  @ApiResponse({ status: 204, description: 'Link deactivated' })
  @ApiResponse({ status: 403, description: 'Only owner can deactivate links' })
  async deactivateShareLink(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
    @Param('type') type: ShareLinkType,
  ) {
    await this.shareLinksService.deactivateLink(uuid, user.id, type);
  }

  @Get('share/:token')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'token', description: 'Share link token' })
  @ApiOperation({
    summary: 'Get public collection view',
    description: 'View a shared collection without authentication',
  })
  @ApiResponse({ status: 200, description: 'Collection view retrieved' })
  @ApiResponse({ status: 404, description: 'Invalid or inactive share link' })
  async getPublicCollection(@Param('token') token: string) {
    const { shareLink, collection, entries } = await this.shareLinksService.validateAndGetShareLink(token);

    return {
      collection: {
        uuid: collection.uuid,
        name: collection.name,
        description: collection.description,
        game: collection.game,
        is_public: collection.is_public,
        owner: {
          username: collection.owner?.username,
          avatar_url: collection.owner?.avatar_url,
        },
      },
      link_type: shareLink.type,
      entries: entries.map((e) => ({
        uuid: e.uuid,
        quantity: e.quantity,
        holder: e.holder,
        condition: e.condition,
        language: e.language,
        foil: e.foil,
        notes: e.notes,
        card: {
          uuid: e.card_definition?.uuid,
          name: e.card_definition?.name,
          card_code: e.card_definition?.card_code,
          set_code: e.card_definition?.set_code,
          set_name: e.card_definition?.set_name,
          type: e.card_definition?.type,
          image_url: e.card_definition?.image_url,
        },
      })),
    };
  }
}
