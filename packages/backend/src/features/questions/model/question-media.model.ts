import { type UUID } from 'node:crypto';
import { QuizzemModel } from '~/core/db/quizzem.model.js';
import { type MediaKind } from '~/features/questions/model/enums/media-kinds.enum.js';
import { type MediaStatus } from '~/features/questions/model/enums/media-status.enum.js';

/**
 * Metadata of a media file. The file itself lives in object storage under a key
 * derived from `id`; nothing about its location is stored here.
 */
export class QuestionMediaModel extends QuizzemModel {
  /** Owner; only they may use or delete the file. */
  user_id: UUID;
  kind: MediaKind;
  status: MediaStatus;
  mime_type: string;
  size_bytes: number;
  /** Original file name, for the editor. */
  name: string | null;
}
