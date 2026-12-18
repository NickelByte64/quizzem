import { IsOptional, IsString, MaxLength } from 'class-validator';
import { CreateQuestionItemDto } from '~/features/questions/dto/create-question/question-bodies/create-question-item.dto.js';

export class CreateQuestionOrderItemDto extends CreateQuestionItemDto {
  /** e.g. "1969", shown at reveal */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  value?: string | null;
}
