import { type UUID } from 'node:crypto';

export class SessionModel {
  id: UUID;
  created_at: Date;
  host_id: UUID;
  // sha256 hex = 64 chars
  token_hash: string;
  expires_at: Date;
}
