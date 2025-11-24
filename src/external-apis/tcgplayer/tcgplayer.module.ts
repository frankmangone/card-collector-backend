import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TCGPlayerApiService } from './services/tcgplayer-api.service';

@Module({
  imports: [HttpModule],
  providers: [TCGPlayerApiService],
  exports: [TCGPlayerApiService],
})
export class TCGPlayerModule {}
