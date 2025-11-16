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
@Index(['game', 'card_code'])
@Index(['game', 'name'])
@Index(['external_id'])
@Index(['game'])
export class CardDefinition {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'uuid', generated: 'uuid' })
  uuid: string;

  @Column({ type: 'varchar', nullable: true })
  external_id: string;

  @Column({ type: 'enum', enum: GameType })
  game: GameType;

  @Column({ type: 'varchar', length: 50 })
  set_code: string;

  @Column({ type: 'varchar', length: 255 })
  set_name: string;

  @Column({ type: 'varchar', length: 100 })
  card_code: string;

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

  @Column({ type: 'varchar' })
  image_url: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
