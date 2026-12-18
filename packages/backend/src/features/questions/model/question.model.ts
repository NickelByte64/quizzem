import { type UUID } from 'node:crypto';
import { QuizzemModel } from '~/core/db/quizzem.model.js';
import { QuestionType } from '~/features/questions/model/enums/question-type.enum.js';
import { type QuestionBodyModelMap } from '~/features/questions/model/question-body.model.js';
import { QuestionMemorizeModel } from '~/features/questions/model/question-memorize.model.js';

export class QuestionModel<
  T extends QuestionType = QuestionType,
> extends QuizzemModel {
  type: T;
  // null when the question is only media
  prompt: string | null;
  media_id: UUID | null;
  category_id: UUID | null;
  level: number;
  memorize: QuestionMemorizeModel | null;
  body: QuestionBodyModelMap[T];
  user_id: UUID;
}

export type AnyQuestionModel = {
  [T in QuestionType]: QuestionModel<T>;
}[QuestionType];
