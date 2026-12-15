import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { UUID } from 'node:crypto';
import { AuthStore } from '~/features/auth/store/auth.store.js';
import { UserDto } from '~/features/users/dto/user.dto.js';

@Injectable()
export class AuthContextService {
  constructor(private readonly clsService: ClsService<AuthStore>) {}

  get user(): UserDto {
    const user = this.clsService.get('user');
    if (!user) {
      throw new Error('AuthContext used outside an authenticated request.');
    }
    return user;
  }

  get userId(): UUID {
    return this.user.id;
  }

  get sessionId(): UUID {
    const id = this.clsService.get('sessionId');
    if (!id) {
      throw new Error('AuthContext used outside an authenticated request.');
    }
    return id;
  }
}
