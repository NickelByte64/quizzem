import { MemorizeWhere } from '~/features/questions/model/enums/memorize-where.enum.js';
import { type UUID } from 'node:crypto';

export class QuestionMemorizeModel {
  // at least one of text and media_id is set
  text: string | null;
  /** References question_media.id; not enforced by a foreign key inside JSON. */
  media_id: UUID | null;
  seconds: number;
  where: MemorizeWhere;
}
