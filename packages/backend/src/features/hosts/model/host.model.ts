import type { UUID } from 'node:crypto';

export class HostModel {
  id: UUID;
  name: string;
  // pin will be encrypted
  pin: string;
  created_at: Date;
  updated_at: Date | null;
}
