import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { type UUID } from 'node:crypto';

export class QuestionItemDto {
  /** Required unless `mediaId` is set. */
  @ValidateIf((o: QuestionItemDto) => o.mediaId == null || o.text != null)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  text?: string | null;

  @IsOptional()
  @IsUUID()
  mediaId?: UUID | null;
}

export class QuestionOrderItemDto extends QuestionItemDto {
  /** e.g. "1969", shown at reveal */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  value?: string | null;
}
