import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  Index,
  ForeignKey,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { CollectionEntry } from './collection-entry.entity';
import { CollectionCollaborator } from './collection-collaborator.entity';
import { ShareLink } from './share-link.entity';
import { GameType } from '../../cards/entities/card-definition.entity';

@Entity('collections')
@Index(['owner_id'])
@Index(['game'])
export class Collection {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'uuid', generated: 'uuid' })
  uuid: string;

  @Column()
  owner_id: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @ForeignKey(() => User)
  owner: User;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'enum', enum: GameType })
  game: GameType;

  @Column({ type: 'boolean', default: false })
  is_public: boolean;

  @Column({ type: 'json', nullable: true })
  extra_metadata: Record<string, any>;

  @OneToMany(
    () => CollectionEntry,
    (entry) => entry.collection,
    { cascade: true, onDelete: 'CASCADE' },
  )
  entries: CollectionEntry[];

  @OneToMany(
    () => CollectionCollaborator,
    (collab) => collab.collection,
    { cascade: true, onDelete: 'CASCADE' },
  )
  collaborators: CollectionCollaborator[];

  @OneToMany(
    () => ShareLink,
    (link) => link.collection,
    { cascade: true, onDelete: 'CASCADE' },
  )
  share_links: ShareLink[];

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
