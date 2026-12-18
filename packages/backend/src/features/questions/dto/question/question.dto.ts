import { type UUID } from 'node:crypto';
import { QuizzemDto } from '~/core/dto/quizzem.dto.js';
import { type QuestionBodyDto } from '~/features/questions/dto/question/question-body.dto.js';
import { type QuestionMediaDto } from '~/features/questions/dto/question/question-media.dto.js';
import { type QuestionMemorizeDto } from '~/features/questions/dto/question/question-memorize.dto.js';
import { type QuestionType } from '~/features/questions/model/enums/question-type.enum.js';
import { type UserDto } from '~/features/users/dto/user.dto.js';

export class QuestionDto<
  T extends QuestionType = QuestionType,
> extends QuizzemDto {
  type: T;
  // null when the question is only media
  prompt: string | null;
  // An entry of `media`.
  mediaId: UUID | null;
  level: number;
  memorize: QuestionMemorizeDto | null;
  body: QuestionBodyDto;
  user: UserDto;
  /** Every media file the question refers to, by `mediaId` anywhere in it. */
  media: QuestionMediaDto[];
}
