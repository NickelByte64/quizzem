import { type UUID } from 'node:crypto';

export class UserDto {
  id: UUID;
  name: string;
  createdAt: Date;
  updatedAt: Date | null;
}
