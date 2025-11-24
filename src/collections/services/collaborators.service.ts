import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CollectionCollaborator, CollaboratorRole } from '../entities/collection-collaborator.entity';
import { Collection } from '../entities/collection.entity';
import { User } from '../../users/entities/user.entity';
import { UsersService } from '../../users/users.service';

@Injectable()
export class CollaboratorsService {
  constructor(
    @InjectRepository(CollectionCollaborator)
    private collaboratorsRepository: Repository<CollectionCollaborator>,
    @InjectRepository(Collection)
    private collectionsRepository: Repository<Collection>,
    private usersService: UsersService,
  ) {}

  async addCollaborator(
    collectionId: number,
    ownerId: number,
    email: string,
    role: CollaboratorRole,
  ): Promise<CollectionCollaborator> {
    // Verify owner
    const collection = await this.collectionsRepository.findOne({
      where: { id: collectionId },
    });

    if (!collection) {
      throw new NotFoundException('Collection not found');
    }

    if (collection.owner_id !== ownerId) {
      throw new ForbiddenException('Only the owner can add collaborators');
    }

    // Find user by email
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new NotFoundException(`User with email ${email} not found`);
    }

    // Check if already a collaborator
    const existing = await this.collaboratorsRepository.findOne({
      where: { collection_id: collectionId, user_id: user.id },
    });

    if (existing) {
      throw new BadRequestException('User is already a collaborator');
    }

    // Don't allow adding owner as editor/viewer
    if (user.id === ownerId && role !== CollaboratorRole.OWNER) {
      throw new BadRequestException('Owner must have owner role');
    }

    const collaborator = this.collaboratorsRepository.create({
      collection_id: collectionId,
      user_id: user.id,
      role,
    });

    const saved = await this.collaboratorsRepository.save(collaborator);
    return this.collaboratorsRepository.findOne({
      where: { id: saved.id },
      relations: ['user'],
    }) as Promise<CollectionCollaborator>;
  }

  async updateCollaboratorRole(
    collectionId: number,
    ownerId: number,
    collaboratorId: number,
    newRole: CollaboratorRole,
  ): Promise<CollectionCollaborator> {
    // Verify owner
    const collection = await this.collectionsRepository.findOne({
      where: { id: collectionId },
    });

    if (!collection) {
      throw new NotFoundException('Collection not found');
    }

    if (collection.owner_id !== ownerId) {
      throw new ForbiddenException('Only the owner can update collaborators');
    }

    const collaborator = await this.collaboratorsRepository.findOne({
      where: { id: collaboratorId, collection_id: collectionId },
    });

    if (!collaborator) {
      throw new NotFoundException('Collaborator not found');
    }

    // Can't change owner role
    if (collaborator.user_id === ownerId) {
      throw new BadRequestException('Cannot change owner role');
    }

    collaborator.role = newRole;
    const saved = await this.collaboratorsRepository.save(collaborator);
    return this.collaboratorsRepository.findOne({
      where: { id: saved.id },
      relations: ['user'],
    }) as Promise<CollectionCollaborator>;
  }

  async removeCollaborator(
    collectionId: number,
    ownerId: number,
    collaboratorId: number,
  ): Promise<void> {
    // Verify owner
    const collection = await this.collectionsRepository.findOne({
      where: { id: collectionId },
    });

    if (!collection) {
      throw new NotFoundException('Collection not found');
    }

    if (collection.owner_id !== ownerId) {
      throw new ForbiddenException('Only the owner can remove collaborators');
    }

    const collaborator = await this.collaboratorsRepository.findOne({
      where: { id: collaboratorId, collection_id: collectionId },
    });

    if (!collaborator) {
      throw new NotFoundException('Collaborator not found');
    }

    // Can't remove owner
    if (collaborator.user_id === ownerId) {
      throw new BadRequestException('Cannot remove the owner');
    }

    await this.collaboratorsRepository.remove(collaborator);
  }

  async getCollaborators(collectionId: number): Promise<CollectionCollaborator[]> {
    return this.collaboratorsRepository.find({
      where: { collection_id: collectionId },
      relations: ['user'],
    });
  }
}
