import { type UUID } from 'node:crypto';
import { type QuestionType } from '~/features/questions/model/enums/question-type.enum.js';
import { type QuestionBodyModelMap } from '~/features/questions/model/question-body.model.js';
import { type QuestionMemorizeModel } from '~/features/questions/model/question-memorize.model.js';

/** The columns an update replaces. No `user_id`: the owner never changes. */
export class UpdateQuestionModel {
  type: QuestionType;
  prompt: string | null;
  level: number;
  media_id: UUID | null;
  memorize: QuestionMemorizeModel | null;
  body: QuestionBodyModelMap[QuestionType];
}
