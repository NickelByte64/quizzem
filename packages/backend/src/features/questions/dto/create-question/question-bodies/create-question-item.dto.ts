import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { type UUID } from 'node:crypto';

export class CreateQuestionItemDto {
  /** Required unless `mediaId` is set. */
  @ValidateIf((o: CreateQuestionItemDto) => o.mediaId == null || o.text != null)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  text?: string | null;

  @IsOptional()
  @IsUUID()
  mediaId?: UUID | null;
}
