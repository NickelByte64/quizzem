import { Type } from 'class-transformer';
import { IsDefined, ValidateNested } from 'class-validator';
import { QuestionItemDto } from '~/features/questions/dto/question-bodies/question-item.dto.js';

export class QuestionMatchPairDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => QuestionItemDto)
  left: QuestionItemDto;

  @IsDefined()
  @ValidateNested()
  @Type(() => QuestionItemDto)
  right: QuestionItemDto;
}
