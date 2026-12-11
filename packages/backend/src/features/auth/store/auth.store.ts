import { ClsStore } from 'nestjs-cls';
import { type UUID } from 'node:crypto';
import { type HostDto } from '~/features/hosts/dto/host.dto.js';

export interface AuthStore extends ClsStore {
  host?: HostDto;
  sessionId?: UUID;
}
