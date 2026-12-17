import { BuzzerBodyDto } from '~/features/questions/dto/question-bodies/buzzer-body.dto.js';
import { ChoiceBodyDto } from '~/features/questions/dto/question-bodies/choice-body.dto.js';
import { EstimateBodyDto } from '~/features/questions/dto/question-bodies/estimate-body.dto.js';
import { MapBodyDto } from '~/features/questions/dto/question-bodies/map-body.dto.js';
import { MatchBodyDto } from '~/features/questions/dto/question-bodies/match-body.dto.js';
import { OrderBodyDto } from '~/features/questions/dto/question-bodies/order-body.dto.js';
import { TextBodyDto } from '~/features/questions/dto/question-bodies/text-body.dto.js';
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
  [QUESTION_TYPES.BUZZER]: BuzzerBodyDto,
  [QUESTION_TYPES.CHOICE]: ChoiceBodyDto,
  [QUESTION_TYPES.ESTIMATE]: EstimateBodyDto,
  [QUESTION_TYPES.TEXT]: TextBodyDto,
  [QUESTION_TYPES.MAP]: MapBodyDto,
  [QUESTION_TYPES.ORDER]: OrderBodyDto,
  [QUESTION_TYPES.MATCH]: MatchBodyDto,
} as const satisfies Record<QuestionType, new () => object>;

/** A validated body; which one is decided by the question's `type`. */
export type CreateQuestionBodyDto = InstanceType<
  (typeof CREATE_QUESTION_BODY_DTOS)[QuestionType]
>;
