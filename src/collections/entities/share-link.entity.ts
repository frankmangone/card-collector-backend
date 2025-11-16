import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  ForeignKey,
  Index,
  Unique,
} from 'typeorm';
import { Collection } from './collection.entity';

export enum ShareLinkType {
  PUBLIC_VIEW = 'public_view',
  TRADE = 'trade',
  WISHLIST = 'wishlist',
}

@Entity('share_links')
@Index(['token'])
@Unique(['collection_id', 'type'])
export class ShareLink {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'uuid', generated: 'uuid' })
  uuid: string;

  @Column()
  collection_id: number;

  @ManyToOne(() => Collection, (collection) => collection.share_links, {
    onDelete: 'CASCADE',
  })
  @ForeignKey(() => Collection)
  collection: Collection;

  @Column({ type: 'enum', enum: ShareLinkType })
  type: ShareLinkType;

  @Column({ type: 'varchar', length: 64, unique: true })
  token: string;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
