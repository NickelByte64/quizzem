import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { QuestionRevealDto } from '~/features/questions/dto/question-bodies/question-reveal.dto.js';

export class BuzzerBodyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  answer: string;

  /** Needs the question's media: the reveal is applied to it. */
  @IsOptional()
  @ValidateNested()
  @Type(() => QuestionRevealDto)
  reveal?: QuestionRevealDto | null;
}
