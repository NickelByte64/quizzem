import { UUID } from 'node:crypto';

export interface ShowListItemDto {
  id: UUID;
  title: string;
  createdAt: Date;
  updatedAt: Date | null;
}
