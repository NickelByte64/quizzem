import { ClsStore } from 'nestjs-cls';
import { type UUID } from 'node:crypto';
import { UserDto } from '~/features/users/dto/user.dto.js';

export interface AuthStore extends ClsStore {
  user?: UserDto;
  sessionId?: UUID;
}
