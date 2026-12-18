import { QuestionItemDto } from '~/features/questions/dto/question/question-bodies/question-item.dto.js';

export class QuestionOrderItemDto extends QuestionItemDto {
  // e.g. "1969", shown at reveal
  value: string | null;
}
