import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Collection } from './entities/collection.entity';
import { CollectionEntry } from './entities/collection-entry.entity';
import { CollectionCollaborator } from './entities/collection-collaborator.entity';
import { ShareLink } from './entities/share-link.entity';
import { CollectionsService } from './collections.service';
import { CollaboratorsService } from './collaborators.service';
import { ShareLinksService } from './share-links.service';
import { CollectionsController } from './collections.controller';
import { CollaboratorsController } from './collaborators.controller';
import { ShareLinksController } from './share-links.controller';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Collection,
      CollectionEntry,
      CollectionCollaborator,
      ShareLink,
    ]),
    UsersModule,
  ],
  providers: [CollectionsService, CollaboratorsService, ShareLinksService],
  controllers: [
    CollectionsController,
    CollaboratorsController,
    ShareLinksController,
  ],
})
export class CollectionsModule {}
