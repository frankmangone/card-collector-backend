import { IsEnum } from 'class-validator';
import { CollaboratorRole } from '../entities/collection-collaborator.entity';

export class UpdateCollaboratorDto {
  @IsEnum(CollaboratorRole)
  role: CollaboratorRole;
}
