import type { UUID } from 'node:crypto';

export class UserModel {
  id: UUID;
  name: string;
  // password is be encrypted
  password: string;
  created_at: Date;
  updated_at: Date | null;
}
