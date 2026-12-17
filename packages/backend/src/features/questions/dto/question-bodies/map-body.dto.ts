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
import { QuestionPointDto } from '~/features/questions/dto/question-bodies/question-point.dto.js';

export class MapBodyDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => QuestionPointDto)
  answer: QuestionPointDto;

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
