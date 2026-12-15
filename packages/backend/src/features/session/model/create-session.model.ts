import { type UUID } from 'node:crypto';

export class CreateSessionModel {
  user_id: UUID;
  token_hash: string;
  expires_at: Date;
}
