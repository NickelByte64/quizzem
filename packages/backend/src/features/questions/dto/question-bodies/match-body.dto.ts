import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { QuestionMatchPairDto } from '~/features/questions/dto/question-bodies/question-match-pair.dto.js';

export class MatchBodyDto {
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => QuestionMatchPairDto)
  pairs: QuestionMatchPairDto[];
}
