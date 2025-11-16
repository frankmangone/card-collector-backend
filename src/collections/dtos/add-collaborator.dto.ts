import { IsEmail, IsEnum } from 'class-validator';
import { CollaboratorRole } from '../entities/collection-collaborator.entity';

export class AddCollaboratorDto {
  @IsEmail()
  email: string;

  @IsEnum(CollaboratorRole)
  role: CollaboratorRole;
}
