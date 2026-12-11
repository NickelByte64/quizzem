import { UUID } from 'node:crypto';

export class SessionHostModel {
  session_id: UUID;
  session_created_at: Date;
  session_expires_at: Date;
  host_id: UUID;
  host_name: string;
  host_created_at: Date;
  host_updated_at: Date | null;
}
