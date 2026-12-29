import { CreateQuestionDto } from '~/features/questions/dto/create-question/create-question.dto.js';

/**
 * Replaces the whole question, so it has the same fields and rules as creating one.
 * The owner never changes and is never taken from the request.
 */
export class UpdateQuestionDto extends CreateQuestionDto {}
