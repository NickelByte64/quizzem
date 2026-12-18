import { type UUID } from 'node:crypto';
import { type MemorizeWhere } from '~/features/questions/model/enums/memorize-where.enum.js';

export class QuestionMemorizeDto {
  text: string | null;
  // An entry of the question's `media`.
  mediaId: UUID | null;
  seconds: number;
  where: MemorizeWhere;
}
