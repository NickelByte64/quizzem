import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { type UUID } from 'node:crypto';
import { CreateQuestionMemorizeDto } from '~/features/questions/dto/create-question/create-question-memorize.dto.js';
import {
  QUESTION_TYPES,
  type QuestionType,
} from '~/features/questions/model/enums/question-type.enum.js';

/** The owner is always the signed-in user, never taken from the request. */
export class CreateQuestionDto {
  @IsEnum(QUESTION_TYPES)
  type: QuestionType;

  /** Required unless `mediaId` is set (a question that is only media). */
  @ValidateIf((o: CreateQuestionDto) => o.mediaId == null || o.prompt != null)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  prompt?: string | null;

  // smallint column
  @IsInt()
  @Min(0)
  @Max(32767)
  level: number;

  @IsOptional()
  @IsUUID()
  mediaId?: UUID | null;

  @IsOptional()
  @IsUUID()
  categoryId?: UUID | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateQuestionMemorizeDto)
  memorize?: CreateQuestionMemorizeDto | null;

  /** Shape depends on `type`; validated in QuestionsService. */
  @IsObject()
  body: Record<string, unknown>;
}
