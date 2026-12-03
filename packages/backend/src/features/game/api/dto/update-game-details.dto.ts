import { IsArray, IsOptional, IsString, IsUUID } from 'class-validator';
import { type UUID } from 'node:crypto';

export class UpdateGameDetailsDto {
  @IsOptional()
  @IsString()
  title: string | null = null;

  @IsOptional()
  @IsString()
  description: string | null = null;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  questions: UUID[] | null = null;
}
