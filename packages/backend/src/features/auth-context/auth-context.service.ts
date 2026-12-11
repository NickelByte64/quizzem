import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { UUID } from 'node:crypto';
import { AuthStore } from '~/features/auth/store/auth.store.js';
import { HostDto } from '~/features/hosts/dto/host.dto.js';

@Injectable()
export class AuthContextService {
  constructor(private readonly clsService: ClsService<AuthStore>) {}

  get host(): HostDto {
    const host = this.clsService.get('host');
    if (!host) {
      throw new Error('AuthContext used outside an authenticated request.');
    }
    return host;
  }

  get hostId(): UUID {
    return this.host.id;
  }

  get sessionId(): UUID {
    const id = this.clsService.get('sessionId');
    if (!id) {
      throw new Error('AuthContext used outside an authenticated request.');
    }
    return id;
  }
}
