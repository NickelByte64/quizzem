import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateTextBodyDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  answer?: string | null;
}
