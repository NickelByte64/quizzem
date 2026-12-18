import { type UUID } from 'node:crypto';

export class QuizzemDto {
  id: UUID;
  createdAt: Date;
  updatedAt: Date | null;
  deletedAt: Date | null;
}
