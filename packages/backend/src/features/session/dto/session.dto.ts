import { UUID } from 'node:crypto';
import { HostDto } from '~/features/hosts/dto/host.dto.js';

export class SessionDto {
  id: UUID;
  createdAt: Date;
  expiresAt: Date;
  host: HostDto;
}
