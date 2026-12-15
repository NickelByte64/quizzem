import { UUID } from 'node:crypto';
import { UserDto } from '~/features/users/dto/user.dto.js';

export class SessionDto {
  id: UUID;
  createdAt: Date;
  expiresAt: Date;
  user: UserDto;
}
