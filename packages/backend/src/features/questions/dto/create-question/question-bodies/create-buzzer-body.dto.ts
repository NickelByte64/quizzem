import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CreateQuestionRevealDto } from '~/features/questions/dto/create-question/question-bodies/create-question-reveal.dto.js';

export class CreateBuzzerBodyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  answer: string;

  /** Needs the question's media: the reveal is applied to it. */
  @IsOptional()
  @ValidateNested()
  @Type(() => CreateQuestionRevealDto)
  reveal?: CreateQuestionRevealDto | null;
}
