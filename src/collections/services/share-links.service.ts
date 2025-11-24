import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes } from 'crypto';
import { ShareLink, ShareLinkType } from '../entities/share-link.entity';
import { Collection } from '../entities/collection.entity';
import { CollectionEntry } from '../entities/collection-entry.entity';

@Injectable()
export class ShareLinksService {
  constructor(
    @InjectRepository(ShareLink)
    private shareLinksRepository: Repository<ShareLink>,
    @InjectRepository(Collection)
    private collectionsRepository: Repository<Collection>,
    @InjectRepository(CollectionEntry)
    private entriesRepository: Repository<CollectionEntry>,
  ) {}

  private generateToken(): string {
    return randomBytes(32).toString('hex');
  }

  async generateOrGetLink(
    collectionUuid: string,
    userId: number,
    type: ShareLinkType,
  ): Promise<ShareLink> {
    // Get collection and verify ownership
    const collection = await this.collectionsRepository.findOne({
      where: { uuid: collectionUuid },
    });

    if (!collection) {
      throw new NotFoundException('Collection not found');
    }

    if (collection.owner_id !== userId) {
      throw new ForbiddenException('Only the owner can create share links');
    }

    // Check if link already exists for this type
    let shareLink = await this.shareLinksRepository.findOne({
      where: { collection_id: collection.id, type },
    });

    if (!shareLink) {
      shareLink = this.shareLinksRepository.create({
        collection_id: collection.id,
        type,
        token: this.generateToken(),
        is_active: true,
      });

      return this.shareLinksRepository.save(shareLink);
    }

    return shareLink;
  }

  async validateAndGetShareLink(
    token: string,
  ): Promise<{
    shareLink: ShareLink;
    collection: Collection;
    entries: CollectionEntry[];
  }> {
    const shareLink = await this.shareLinksRepository.findOne({
      where: { token, is_active: true },
      relations: ['collection'],
    });

    if (!shareLink || !shareLink.collection) {
      throw new NotFoundException('Invalid or inactive share link');
    }

    let collection = shareLink.collection;

    // Load owner separately
    const collectionWithOwner = await this.collectionsRepository.findOne({
      where: { id: collection.id },
      relations: ['owner'],
    });
    if (collectionWithOwner) {
      collection = collectionWithOwner;
    }

    // Fetch entries separately with their card definitions
    const entries = await this.entriesRepository.find({
      where: { collection_id: collection.id },
      relations: ['card_definition'],
    });

    // Filter entries based on share link type
    let filteredEntries = entries;
    if (shareLink.type === ShareLinkType.TRADE) {
      filteredEntries = entries.filter((e) => e.is_tradeable);
    } else if (shareLink.type === ShareLinkType.WISHLIST) {
      filteredEntries = entries.filter((e) => e.is_wishlist);
    }

    return { shareLink, collection, entries: filteredEntries };
  }

  async regenerateToken(
    collectionUuid: string,
    userId: number,
    type: ShareLinkType,
  ): Promise<ShareLink> {
    // Get collection and verify ownership
    const collection = await this.collectionsRepository.findOne({
      where: { uuid: collectionUuid },
    });

    if (!collection) {
      throw new NotFoundException('Collection not found');
    }

    if (collection.owner_id !== userId) {
      throw new ForbiddenException('Only the owner can regenerate share links');
    }

    let shareLink = await this.shareLinksRepository.findOne({
      where: { collection_id: collection.id, type },
    });

    if (!shareLink) {
      throw new NotFoundException(`Share link of type ${type} not found`);
    }

    shareLink.token = this.generateToken();
    shareLink.updated_at = new Date();

    return this.shareLinksRepository.save(shareLink);
  }

  async deactivateLink(
    collectionUuid: string,
    userId: number,
    type: ShareLinkType,
  ): Promise<ShareLink> {
    // Get collection and verify ownership
    const collection = await this.collectionsRepository.findOne({
      where: { uuid: collectionUuid },
    });

    if (!collection) {
      throw new NotFoundException('Collection not found');
    }

    if (collection.owner_id !== userId) {
      throw new ForbiddenException('Only the owner can deactivate share links');
    }

    const shareLink = await this.shareLinksRepository.findOne({
      where: { collection_id: collection.id, type },
    });

    if (!shareLink) {
      throw new NotFoundException(`Share link of type ${type} not found`);
    }

    shareLink.is_active = false;
    return this.shareLinksRepository.save(shareLink);
  }

  async getCollectionShareLinks(
    collectionId: number,
  ): Promise<ShareLink[]> {
    return this.shareLinksRepository.find({
      where: { collection_id: collectionId },
    });
  }
}
