import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum GameType {
  ONEPIECE = 'onepiece',
  MTG = 'mtg',
}

@Entity('card_definitions')
@Index(['game', 'cardCode'])
@Index(['game', 'name'])
@Index(['externalId'])
@Index(['game'])
export class CardDefinition {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'uuid', generated: 'uuid' })
  uuid: string;

  @Column({ name: 'external_id', type: 'varchar', nullable: true })
  externalId: string;

  @Column({ type: 'enum', enum: GameType })
  game: GameType;

  @Column({ name: 'set_code', type: 'varchar', length: 50 })
  setCode: string;

  @Column({ name: 'set_name', type: 'varchar', length: 255 })
  setName: string;

  @Column({ name: 'card_code', type: 'varchar', length: 100 })
  cardCode: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  type: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  subtype: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  color: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  rarity: string;

  @Column({ name: 'image_url', type: 'varchar' })
  imageUrl: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
