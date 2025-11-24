import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Collection } from './entities/collection.entity';
import { CollectionEntry } from './entities/collection-entry.entity';
import { CollectionCollaborator } from './entities/collection-collaborator.entity';
import { ShareLink } from './entities/share-link.entity';
import { CardDefinition } from '../cards/entities/card-definition.entity';
import { CollectionsService } from './services/collections.service';
import { CollaboratorsService } from './services/collaborators.service';
import { ShareLinksService } from './services/share-links.service';
import { CollectionsController } from './controllers/collections.controller';
import { CollaboratorsController } from './controllers/collaborators.controller';
import { ShareLinksController } from './controllers/share-links.controller';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Collection,
      CollectionEntry,
      CollectionCollaborator,
      ShareLink,
      CardDefinition,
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
