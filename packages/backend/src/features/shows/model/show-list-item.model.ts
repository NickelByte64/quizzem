import { type UUID } from 'node:crypto';

export class ShowListItemModel {
  id: UUID;
  title: string;
  created_at: Date;
  updated_at: Date | null;
}
