import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Collection } from '../entities/collection.entity';
import { CollectionEntry } from '../entities/collection-entry.entity';
import { CollectionCollaborator, CollaboratorRole } from '../entities/collection-collaborator.entity';
import { CardDefinition } from '../../cards/entities/card-definition.entity';
import { CreateCollectionDto } from '../dtos/create-collection.dto';
import { UpdateCollectionDto } from '../dtos/update-collection.dto';
import { CreateEntryDto } from '../dtos/create-entry.dto';
import { UpdateEntryDto } from '../dtos/update-entry.dto';

@Injectable()
export class CollectionsService {
  constructor(
    @InjectRepository(Collection)
    private collectionsRepository: Repository<Collection>,
    @InjectRepository(CollectionEntry)
    private entriesRepository: Repository<CollectionEntry>,
    @InjectRepository(CollectionCollaborator)
    private collaboratorsRepository: Repository<CollectionCollaborator>,
    @InjectRepository(CardDefinition)
    private cardsRepository: Repository<CardDefinition>,
  ) {}

  async create(
    ownerId: number,
    createCollectionDto: CreateCollectionDto,
  ): Promise<Collection> {
    const collection = this.collectionsRepository.create({
      ...createCollectionDto,
      owner_id: ownerId,
    });

    const saved = await this.collectionsRepository.save(collection);

    // Add owner as collaborator with owner role
    await this.collaboratorsRepository.save({
      collection_id: saved.id,
      user_id: ownerId,
      role: CollaboratorRole.OWNER,
    });

    return saved;
  }

  async findByUuid(uuid: string, userId?: number): Promise<Collection> {
    const collection = await this.collectionsRepository.findOne({
      where: { uuid },
      relations: ['owner', 'collaborators', 'collaborators.user'],
    });

    if (!collection) {
      throw new NotFoundException('Collection not found');
    }

    // Check permissions if userId provided
    if (userId) {
      const hasAccess = await this.checkAccess(collection.id, userId);
      if (!hasAccess && !collection.is_public) {
        throw new ForbiddenException(
          'You do not have access to this collection',
        );
      }
    }

    return collection;
  }

  async findByUser(userId: number): Promise<Collection[]> {
    // Get collections where user is owner or collaborator
    return this.collectionsRepository
      .createQueryBuilder('collection')
      .leftJoinAndSelect('collection.owner', 'owner')
      .leftJoinAndSelect('collection.collaborators', 'collaborators')
      .where('collection.owner_id = :userId', { userId })
      .orWhere('collaborators.user_id = :userId', { userId })
      .distinct(true)
      .orderBy('collection.created_at', 'DESC')
      .getMany();
  }

  async update(
    uuid: string,
    userId: number,
    updateCollectionDto: UpdateCollectionDto,
  ): Promise<Collection> {
    const collection = await this.findByUuid(uuid);

    // Only owner can update
    if (collection.owner_id !== userId) {
      throw new ForbiddenException('Only the owner can update this collection');
    }

    Object.assign(collection, updateCollectionDto);
    return this.collectionsRepository.save(collection);
  }

  async delete(uuid: string, userId: number): Promise<void> {
    const collection = await this.findByUuid(uuid);

    // Only owner can delete
    if (collection.owner_id !== userId) {
      throw new ForbiddenException('Only the owner can delete this collection');
    }

    await this.collectionsRepository.remove(collection);
  }

  async addEntry(
    collectionUuid: string,
    userId: number,
    createEntryDto: CreateEntryDto,
  ): Promise<CollectionEntry> {
    const collection = await this.findByUuid(collectionUuid, userId);

    // Check if user has edit permission
    const canEdit = await this.checkCanEdit(collection.id, userId);
    if (!canEdit) {
      throw new ForbiddenException(
        'You do not have permission to edit this collection',
      );
    }

    // Verify card exists in database (must have been searched first)
    const card = await this.cardsRepository.findOne({
      where: { id: createEntryDto.card_definition_id },
    });

    if (!card) {
      throw new NotFoundException(
        'Card not found. Please search for the card first to add it to your collection.',
      );
    }

    // Check if entry already exists
    const existing = await this.entriesRepository.findOne({
      where: {
        collection_id: collection.id,
        card_definition_id: createEntryDto.card_definition_id,
      },
    });

    if (existing) {
      throw new ConflictException(
        'This card is already in the collection. Use update to modify it.',
      );
    }

    const entry = this.entriesRepository.create({
      ...createEntryDto,
      collection_id: collection.id,
      holder: createEntryDto.holder || 'self', // Default to 'self' if not provided
    });

    return this.entriesRepository.save(entry);
  }

  async updateEntry(
    collectionUuid: string,
    entryUuid: string,
    userId: number,
    updateEntryDto: UpdateEntryDto,
  ): Promise<CollectionEntry> {
    const collection = await this.findByUuid(collectionUuid, userId);

    // Check if user has edit permission
    const canEdit = await this.checkCanEdit(collection.id, userId);
    if (!canEdit) {
      throw new ForbiddenException(
        'You do not have permission to edit this collection',
      );
    }

    const entry = await this.entriesRepository.findOne({
      where: { uuid: entryUuid, collection_id: collection.id },
    });

    if (!entry) {
      throw new NotFoundException('Entry not found in this collection');
    }

    Object.assign(entry, updateEntryDto);
    return this.entriesRepository.save(entry);
  }

  async deleteEntry(
    collectionUuid: string,
    entryUuid: string,
    userId: number,
  ): Promise<void> {
    const collection = await this.findByUuid(collectionUuid, userId);

    // Check if user has edit permission
    const canEdit = await this.checkCanEdit(collection.id, userId);
    if (!canEdit) {
      throw new ForbiddenException(
        'You do not have permission to edit this collection',
      );
    }

    const entry = await this.entriesRepository.findOne({
      where: { uuid: entryUuid, collection_id: collection.id },
    });

    if (!entry) {
      throw new NotFoundException('Entry not found in this collection');
    }

    await this.entriesRepository.remove(entry);
  }

  private async checkAccess(collectionId: number, userId: number): Promise<boolean> {
    const collaborator = await this.collaboratorsRepository.findOne({
      where: { collection_id: collectionId, user_id: userId },
    });
    return !!collaborator;
  }

  private async checkCanEdit(collectionId: number, userId: number): Promise<boolean> {
    const collaborator = await this.collaboratorsRepository.findOne({
      where: { collection_id: collectionId, user_id: userId },
    });

    if (!collaborator) {
      return false;
    }

    return collaborator.role === CollaboratorRole.OWNER || collaborator.role === CollaboratorRole.EDITOR;
  }
}
