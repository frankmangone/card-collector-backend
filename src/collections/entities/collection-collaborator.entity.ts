import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  ForeignKey,
  Unique,
} from 'typeorm';
import { Collection } from './collection.entity';
import { User } from '../../users/entities/user.entity';

export enum CollaboratorRole {
  OWNER = 'owner',
  EDITOR = 'editor',
  VIEWER = 'viewer',
}

@Entity('collection_collaborators')
@Unique(['collection_id', 'user_id'])
export class CollectionCollaborator {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'uuid', generated: 'uuid' })
  uuid: string;

  @Column()
  collection_id: number;

  @ManyToOne(() => Collection, (collection) => collection.collaborators, {
    onDelete: 'CASCADE',
  })
  @ForeignKey(() => Collection)
  collection: Collection;

  @Column()
  user_id: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @ForeignKey(() => User)
  user: User;

  @Column({ type: 'enum', enum: CollaboratorRole })
  role: CollaboratorRole;

  @CreateDateColumn()
  created_at: Date;
}
