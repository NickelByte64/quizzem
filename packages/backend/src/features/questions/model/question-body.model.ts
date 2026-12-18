import { QUESTION_TYPES } from '~/features/questions/model/enums/question-type.enum.js';
import { BuzzerBodyModel } from '~/features/questions/model/question-bodies/buzzer-body.model.js';
import { ChoiceBodyModel } from '~/features/questions/model/question-bodies/choice-body.model.js';
import { EstimateBodyModel } from '~/features/questions/model/question-bodies/estimate-body.model.js';
import { MapBodyModel } from '~/features/questions/model/question-bodies/map-body.model.js';
import { MatchBodyModel } from '~/features/questions/model/question-bodies/match-body.model.js';
import { OrderBodyModel } from '~/features/questions/model/question-bodies/order-body.model.js';
import { TextBodyModel } from '~/features/questions/model/question-bodies/text-body.model.js';

/** Which body a question of each type stores in its `body` column. Type-only: never a stored value itself. */
export interface QuestionBodyModelMap {
  [QUESTION_TYPES.BUZZER]: BuzzerBodyModel;
  [QUESTION_TYPES.CHOICE]: ChoiceBodyModel;
  [QUESTION_TYPES.ESTIMATE]: EstimateBodyModel;
  [QUESTION_TYPES.TEXT]: TextBodyModel;
  [QUESTION_TYPES.MAP]: MapBodyModel;
  [QUESTION_TYPES.ORDER]: OrderBodyModel;
  [QUESTION_TYPES.MATCH]: MatchBodyModel;
}
