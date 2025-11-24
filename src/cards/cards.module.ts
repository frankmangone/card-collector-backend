import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CardsService } from './cards.service';
import { CardsController } from './cards.controller';
import { CardDefinition } from './entities/card-definition.entity';
import { ExternalAPIsModule } from '../external-apis/external-apis.module';

@Module({
  imports: [TypeOrmModule.forFeature([CardDefinition]), ExternalAPIsModule],
  providers: [CardsService],
  controllers: [CardsController],
  exports: [CardsService], // Export for use in other modules
})
export class CardsModule {}
