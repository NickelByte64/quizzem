import { CreateBuzzerBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-buzzer-body.dto.js';
import { CreateChoiceBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-choice-body.dto.js';
import { CreateEstimateBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-estimate-body.dto.js';
import { CreateMapBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-map-body.dto.js';
import { CreateMatchBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-match-body.dto.js';
import { CreateOrderBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-order-body.dto.js';
import { CreateTextBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-text-body.dto.js';
import {
  QUESTION_TYPES,
  type QuestionType,
} from '~/features/questions/model/enums/question-type.enum.js';

/**
 * The body DTO class for each question type. The body's shape depends on the
 * sibling `type` field, which class-transformer cannot dispatch on, so the
 * service validates `body` against this class itself.
 */
export const CREATE_QUESTION_BODY_DTOS = {
  [QUESTION_TYPES.BUZZER]: CreateBuzzerBodyDto,
  [QUESTION_TYPES.CHOICE]: CreateChoiceBodyDto,
  [QUESTION_TYPES.ESTIMATE]: CreateEstimateBodyDto,
  [QUESTION_TYPES.TEXT]: CreateTextBodyDto,
  [QUESTION_TYPES.MAP]: CreateMapBodyDto,
  [QUESTION_TYPES.ORDER]: CreateOrderBodyDto,
  [QUESTION_TYPES.MATCH]: CreateMatchBodyDto,
} as const satisfies Record<QuestionType, new () => object>;

/** A validated body; which one is decided by the question's `type`. */
export type CreateQuestionBodyDto = InstanceType<
  (typeof CREATE_QUESTION_BODY_DTOS)[QuestionType]
>;
