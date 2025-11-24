import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { User } from '../../users/entities/user.entity';
import { CollectionsService } from '../services/collections.service';
import { CreateCollectionDto } from '../dtos/create-collection.dto';
import { UpdateCollectionDto } from '../dtos/update-collection.dto';
import { CreateEntryDto } from '../dtos/create-entry.dto';
import { UpdateEntryDto } from '../dtos/update-entry.dto';

@ApiTags('Collections')
@ApiBearerAuth('access_token')
@Controller('collections')
@UseGuards(JwtAuthGuard)
export class CollectionsController {
  constructor(private collectionsService: CollectionsService) {}

  @Get()
  @ApiOperation({ summary: 'Get user collections', description: 'Get all collections owned or collaborated on by the user' })
  @ApiResponse({ status: 200, description: 'Collections retrieved' })
  async getCollections(@CurrentUser() user: User) {
    return this.collectionsService.findByUser(user.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create collection', description: 'Create a new collection' })
  @ApiResponse({ status: 201, description: 'Collection created' })
  async createCollection(
    @CurrentUser() user: User,
    @Body() createCollectionDto: CreateCollectionDto,
  ) {
    return this.collectionsService.create(user.id, createCollectionDto);
  }

  @Get(':uuid')
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiOperation({ summary: 'Get collection', description: 'Get a specific collection with permission check' })
  @ApiResponse({ status: 200, description: 'Collection retrieved' })
  @ApiResponse({ status: 404, description: 'Collection not found' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getCollection(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
  ) {
    return this.collectionsService.findByUuid(uuid, user.id);
  }

  @Put(':uuid')
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiOperation({ summary: 'Update collection', description: 'Update collection details (owner only)' })
  @ApiResponse({ status: 200, description: 'Collection updated' })
  @ApiResponse({ status: 403, description: 'Only owner can update' })
  @ApiResponse({ status: 404, description: 'Collection not found' })
  async updateCollection(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
    @Body() updateCollectionDto: UpdateCollectionDto,
  ) {
    return this.collectionsService.update(uuid, user.id, updateCollectionDto);
  }

  @Delete(':uuid')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiOperation({ summary: 'Delete collection', description: 'Delete a collection (owner only)' })
  @ApiResponse({ status: 204, description: 'Collection deleted' })
  @ApiResponse({ status: 403, description: 'Only owner can delete' })
  async deleteCollection(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
  ) {
    await this.collectionsService.delete(uuid, user.id);
  }

  @Post(':uuid/entries')
  @HttpCode(HttpStatus.CREATED)
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiOperation({ summary: 'Add entry', description: 'Add a card to collection (editor+)' })
  @ApiResponse({ status: 201, description: 'Entry created' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions' })
  @ApiResponse({ status: 409, description: 'Card already in collection' })
  async addEntry(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
    @Body() createEntryDto: CreateEntryDto,
  ) {
    return this.collectionsService.addEntry(uuid, user.id, createEntryDto);
  }

  @Put(':uuid/entries/:entryUuid')
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiParam({ name: 'entryUuid', description: 'Entry UUID' })
  @ApiOperation({ summary: 'Update entry', description: 'Update card entry in collection (editor+)' })
  @ApiResponse({ status: 200, description: 'Entry updated' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions' })
  @ApiResponse({ status: 404, description: 'Entry not found' })
  async updateEntry(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
    @Param('entryUuid') entryUuid: string,
    @Body() updateEntryDto: UpdateEntryDto,
  ) {
    return this.collectionsService.updateEntry(
      uuid,
      entryUuid,
      user.id,
      updateEntryDto,
    );
  }

  @Delete(':uuid/entries/:entryUuid')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiParam({ name: 'entryUuid', description: 'Entry UUID' })
  @ApiOperation({ summary: 'Delete entry', description: 'Remove card from collection (editor+)' })
  @ApiResponse({ status: 204, description: 'Entry deleted' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions' })
  @ApiResponse({ status: 404, description: 'Entry not found' })
  async deleteEntry(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
    @Param('entryUuid') entryUuid: string,
  ) {
    await this.collectionsService.deleteEntry(uuid, entryUuid, user.id);
  }
}
