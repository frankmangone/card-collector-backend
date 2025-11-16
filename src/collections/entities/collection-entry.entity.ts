import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  Index,
  ForeignKey,
  Unique,
} from 'typeorm';
import { Collection } from './collection.entity';
import { CardDefinition } from '../../cards/entities/card-definition.entity';

export enum CardCondition {
  NM = 'NM',
  LP = 'LP',
  MP = 'MP',
  HP = 'HP',
}

@Entity('collection_entries')
@Index(['collection_id'])
@Index(['card_definition_id'])
@Unique(['collection_id', 'card_definition_id'])
export class CollectionEntry {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'uuid', generated: 'uuid' })
  uuid: string;

  @Column()
  collection_id: number;

  @ManyToOne(() => Collection, (collection) => collection.entries, {
    onDelete: 'CASCADE',
  })
  @ForeignKey(() => Collection)
  collection: Collection;

  @Column()
  card_definition_id: number;

  @ManyToOne(() => CardDefinition, { onDelete: 'CASCADE' })
  @ForeignKey(() => CardDefinition)
  card_definition: CardDefinition;

  @Column({ type: 'integer', default: 1 })
  quantity: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  holder: string;

  @Column({ type: 'enum', enum: CardCondition, nullable: true })
  condition: CardCondition;

  @Column({ type: 'varchar', length: 100, nullable: true })
  language: string;

  @Column({ type: 'boolean', default: false })
  foil: boolean;

  @Column({ type: 'text', nullable: true })
  notes: string;

  @Column({ type: 'boolean', default: false })
  is_tradeable: boolean;

  @Column({ type: 'boolean', default: false })
  is_wishlist: boolean;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
