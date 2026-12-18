import { type BuzzerBodyDto } from '~/features/questions/dto/question/question-bodies/buzzer-body.dto.js';
import { type ChoiceBodyDto } from '~/features/questions/dto/question/question-bodies/choice-body.dto.js';
import { type EstimateBodyDto } from '~/features/questions/dto/question/question-bodies/estimate-body.dto.js';
import { type MapBodyDto } from '~/features/questions/dto/question/question-bodies/map-body.dto.js';
import { type MatchBodyDto } from '~/features/questions/dto/question/question-bodies/match-body.dto.js';
import { type OrderBodyDto } from '~/features/questions/dto/question/question-bodies/order-body.dto.js';
import { type TextBodyDto } from '~/features/questions/dto/question/question-bodies/text-body.dto.js';
import {
  QUESTION_TYPES,
  type QuestionType,
} from '~/features/questions/model/enums/question-type.enum.js';

/** The body a question of each type returns. Type-only: never a value itself. */
export interface QuestionBodyDtoMap {
  [QUESTION_TYPES.BUZZER]: BuzzerBodyDto;
  [QUESTION_TYPES.CHOICE]: ChoiceBodyDto;
  [QUESTION_TYPES.ESTIMATE]: EstimateBodyDto;
  [QUESTION_TYPES.TEXT]: TextBodyDto;
  [QUESTION_TYPES.MAP]: MapBodyDto;
  [QUESTION_TYPES.ORDER]: OrderBodyDto;
  [QUESTION_TYPES.MATCH]: MatchBodyDto;
}

/** A question's body; which one is decided by the question's `type`. */
export type QuestionBodyDto = QuestionBodyDtoMap[QuestionType];
