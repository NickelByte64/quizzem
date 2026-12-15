import { QuestionRevealModel } from '~/features/questions/model/question-reveal.model.js';

export class BuzzerBodyModel {
  answer: string;
  reveal: QuestionRevealModel | null;
}
