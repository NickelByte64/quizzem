import { UUID } from 'node:crypto';

export class SessionUserModel {
  session_id: UUID;
  session_created_at: Date;
  session_expires_at: Date;
  user_id: UUID;
  user_name: string;
  user_created_at: Date;
  user_updated_at: Date | null;
}
