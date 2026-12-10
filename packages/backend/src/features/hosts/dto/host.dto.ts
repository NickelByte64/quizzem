import { type UUID } from 'node:crypto';

export class HostDto {
  id: UUID;
  name: string;
  createdAt: Date;
  updatedAt: Date | null;
}
