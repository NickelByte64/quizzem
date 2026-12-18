import { type UUID } from 'node:crypto';
import { type QuestionType } from '~/features/questions/model/enums/question-type.enum.js';
import { type QuestionBodyModelMap } from '~/features/questions/model/question-body.model.js';
import { type QuestionMemorizeModel } from '~/features/questions/model/question-memorize.model.js';

export class CreateQuestionModel {
  user_id: UUID;
  type: QuestionType;
  prompt: string | null;
  level: number;
  media_id: UUID | null;
  category_id: UUID | null;
  memorize: QuestionMemorizeModel | null;
  body: QuestionBodyModelMap[QuestionType];
}
