import { Type } from 'class-transformer';
import { IsDefined, ValidateNested } from 'class-validator';
import { CreateQuestionItemDto } from '~/features/questions/dto/create-question/question-bodies/create-question-item.dto.js';

export class CreateQuestionMatchPairDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => CreateQuestionItemDto)
  left: CreateQuestionItemDto;

  @IsDefined()
  @ValidateNested()
  @Type(() => CreateQuestionItemDto)
  right: CreateQuestionItemDto;
}
