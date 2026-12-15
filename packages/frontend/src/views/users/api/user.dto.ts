import type { UUID } from 'node:crypto';

export type UserDto = {
  id: UUID;
  name: string;
  createdAt: Date;
  updatedAt: Date | null;
};
