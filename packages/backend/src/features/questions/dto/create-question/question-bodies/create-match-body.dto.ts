import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { CreateQuestionMatchPairDto } from '~/features/questions/dto/create-question/question-bodies/create-question-match-pair.dto.js';

export class CreateMatchBodyDto {
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => CreateQuestionMatchPairDto)
  pairs: CreateQuestionMatchPairDto[];
}
