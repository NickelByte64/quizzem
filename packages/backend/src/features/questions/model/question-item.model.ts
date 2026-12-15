import { QuestionMediaModel } from '~/features/questions/model/question-media.model.js';

export class QuestionItemModel {
  // at least one of text and media is set
  text: string | null;
  media: QuestionMediaModel | null;
}
