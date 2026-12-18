import { QuestionRevealDto } from '~/features/questions/dto/question/question-bodies/question-reveal.dto.js';

export class BuzzerBodyDto {
  answer: string;
  // Needs the question's media: the reveal is applied to it.
  reveal: QuestionRevealDto | null;
}
