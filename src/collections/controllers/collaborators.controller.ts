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
  ParseIntPipe,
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
import { CollaboratorsService } from '../services/collaborators.service';
import { AddCollaboratorDto } from '../dtos/add-collaborator.dto';
import { UpdateCollaboratorDto } from '../dtos/update-collaborator.dto';

@ApiTags('Collaborators')
@ApiBearerAuth('access_token')
@Controller('collections/:uuid/collaborators')
@UseGuards(JwtAuthGuard)
export class CollaboratorsController {
  constructor(
    private collectionsService: CollectionsService,
    private collaboratorsService: CollaboratorsService,
  ) {}

  @Get()
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiOperation({ summary: 'List collaborators', description: 'Get all collaborators in a collection' })
  @ApiResponse({ status: 200, description: 'Collaborators retrieved' })
  async getCollaborators(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
  ) {
    const collection = await this.collectionsService.findByUuid(uuid, user.id);
    return this.collaboratorsService.getCollaborators(collection.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiOperation({ summary: 'Add collaborator', description: 'Invite user to collaborate (owner only)' })
  @ApiResponse({ status: 201, description: 'Collaborator added' })
  @ApiResponse({ status: 403, description: 'Only owner can add collaborators' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async addCollaborator(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
    @Body() addCollaboratorDto: AddCollaboratorDto,
  ) {
    const collection = await this.collectionsService.findByUuid(uuid, user.id);
    return this.collaboratorsService.addCollaborator(
      collection.id,
      user.id,
      addCollaboratorDto.email,
      addCollaboratorDto.role,
    );
  }

  @Put(':collaboratorId')
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiParam({ name: 'collaboratorId', description: 'Collaborator ID' })
  @ApiOperation({ summary: 'Update collaborator role', description: 'Change collaborator role (owner only)' })
  @ApiResponse({ status: 200, description: 'Collaborator updated' })
  @ApiResponse({ status: 403, description: 'Only owner can update collaborators' })
  async updateCollaborator(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
    @Param('collaboratorId', ParseIntPipe) collaboratorId: number,
    @Body() updateCollaboratorDto: UpdateCollaboratorDto,
  ) {
    const collection = await this.collectionsService.findByUuid(uuid, user.id);
    return this.collaboratorsService.updateCollaboratorRole(
      collection.id,
      user.id,
      collaboratorId,
      updateCollaboratorDto.role,
    );
  }

  @Delete(':collaboratorId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'uuid', description: 'Collection UUID' })
  @ApiParam({ name: 'collaboratorId', description: 'Collaborator ID' })
  @ApiOperation({ summary: 'Remove collaborator', description: 'Remove collaborator from collection (owner only)' })
  @ApiResponse({ status: 204, description: 'Collaborator removed' })
  @ApiResponse({ status: 403, description: 'Only owner can remove collaborators' })
  async removeCollaborator(
    @CurrentUser() user: User,
    @Param('uuid') uuid: string,
    @Param('collaboratorId', ParseIntPipe) collaboratorId: number,
  ) {
    const collection = await this.collectionsService.findByUuid(uuid, user.id);
    await this.collaboratorsService.removeCollaborator(
      collection.id,
      user.id,
      collaboratorId,
    );
  }
}
