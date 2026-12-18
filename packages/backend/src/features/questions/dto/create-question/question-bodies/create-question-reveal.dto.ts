import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  Min,
} from 'class-validator';
import {
  REVEAL_KINDS,
  type RevealKind,
} from '~/features/questions/model/enums/reveal-kind.enum.js';

export class CreateQuestionRevealDto {
  @IsEnum(REVEAL_KINDS)
  kind: RevealKind;

  @IsInt()
  @Min(1)
  seconds: number;

  /** Used only by RevealKind.SNIPPETS. */
  @IsOptional()
  @IsArray()
  @IsNumber({ allowNaN: false, allowInfinity: false }, { each: true })
  steps?: number[];
}
