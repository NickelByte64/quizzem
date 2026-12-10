import { type UUID } from 'node:crypto';

export class CreateSessionModel {
  host_id: UUID;
  token_hash: string;
  expires_at: Date;
}
