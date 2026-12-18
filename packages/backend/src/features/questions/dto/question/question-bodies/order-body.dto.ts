import { QuestionOrderItemDto } from '~/features/questions/dto/question/question-bodies/question-order-item.dto.js';

export class OrderBodyDto {
  /** In the correct order. */
  items: QuestionOrderItemDto[];
}
