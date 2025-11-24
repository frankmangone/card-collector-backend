import { IsString, IsEnum, IsOptional, IsBoolean, MaxLength, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { GameType } from '../../cards/entities/card-definition.entity';

export class CreateCollectionDto {
  @ApiProperty({
    example: 'My One Piece Collection',
    description: 'Name of the collection',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({
    example: 'Collecting cards from the Wano Arc',
    description: 'Description of the collection',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiProperty({
    example: 'onepiece',
    description: `Game type (${Object.values(GameType).join(', ')})`,
    enum: Object.values(GameType),
  })
  @IsEnum(GameType)
  game: GameType;

  @ApiPropertyOptional({
    example: false,
    description: 'Whether the collection is publicly visible',
  })
  @IsOptional()
  @IsBoolean()
  is_public?: boolean;

  @ApiPropertyOptional({
    example: { customField: 'customValue' },
    description: 'Additional metadata as JSON object',
  })
  @IsOptional()
  @IsObject()
  extra_metadata?: Record<string, any>;
}
