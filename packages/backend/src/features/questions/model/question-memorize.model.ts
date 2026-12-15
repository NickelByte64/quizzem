import { MemorizeWhere } from '~/features/questions/enums/memorize-where.enum.js';
import { QuestionMediaModel } from '~/features/questions/model/question-media.model.js';

export class QuestionMemorizeModel {
  // at least one of text and media is set
  text: string | null;
  media: QuestionMediaModel | null;
  seconds: number;
  where: MemorizeWhere;
}
