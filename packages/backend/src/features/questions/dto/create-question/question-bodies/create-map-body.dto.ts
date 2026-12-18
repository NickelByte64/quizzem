import { Type } from 'class-transformer';
import {
  IsDefined,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CreateQuestionPointDto } from '~/features/questions/dto/create-question/question-bodies/create-question-point.dto.js';

export class CreateMapBodyDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => CreateQuestionPointDto)
  answer: CreateQuestionPointDto;

  /** Shown at reveal, e.g. "Timbuktu, Mali". */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  label?: string | null;

  /** Map width / height. */
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @IsPositive()
  aspect: number;
}
