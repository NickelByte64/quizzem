import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { type UUID } from 'node:crypto';
import {
  MEMORIZE_WHERE,
  type MemorizeWhere,
} from '~/features/questions/model/enums/memorize-where.enum.js';

export class CreateQuestionMemorizeDto {
  /** Required unless `mediaId` is set. */
  @ValidateIf(
    (o: CreateQuestionMemorizeDto) => o.mediaId == null || o.text != null,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  text?: string | null;

  @IsOptional()
  @IsUUID()
  mediaId?: UUID | null;

  @IsInt()
  @Min(1)
  seconds: number;

  @IsEnum(MEMORIZE_WHERE)
  where: MemorizeWhere;
}
