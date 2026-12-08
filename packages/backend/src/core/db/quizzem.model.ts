import type { UUID } from 'node:crypto';

export class QuizzemModel {
  id: UUID;
  created_at: Date;
  updated_at: Date | null;
  deleted_at: Date | null;
}
