import { IsOptional, IsString } from 'class-validator';

export class UpdateGameDto {
  @IsOptional()
  @IsString()
  title: string | null = null;

  @IsOptional()
  @IsString()
  description: string | null = null;
}
