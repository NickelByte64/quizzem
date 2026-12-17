import { IsOptional, IsString, MaxLength } from 'class-validator';

export class TextBodyDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  answer?: string | null;
}
