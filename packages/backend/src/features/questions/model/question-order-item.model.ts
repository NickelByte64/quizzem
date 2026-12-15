import { QuestionItemModel } from '~/features/questions/model/question-item.model.js';

export class QuestionOrderItemModel extends QuestionItemModel {
  value: string | null; // e.g. "1969", shown at reveal
}
