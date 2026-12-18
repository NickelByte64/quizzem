import { QuestionItemDto } from '~/features/questions/dto/question/question-bodies/question-item.dto.js';

export class QuestionMatchPairDto {
  left: QuestionItemDto;
  right: QuestionItemDto;
}
