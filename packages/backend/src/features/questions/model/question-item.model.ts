import { type UUID } from 'node:crypto';

export class QuestionItemModel {
  // at least one of text and media_id is set
  text: string | null;
  /** References question_media.id; not enforced by a foreign key inside JSON. */
  media_id: UUID | null;
}
