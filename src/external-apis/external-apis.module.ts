import { Module } from '@nestjs/common';
import { TCGPlayerModule } from './tcgplayer/tcgplayer.module';

@Module({
  imports: [TCGPlayerModule],
  exports: [TCGPlayerModule],
})
export class ExternalAPIsModule {}
