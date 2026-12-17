import { IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class EstimateBodyDto {
  @IsNumber({ allowNaN: false, allowInfinity: false })
  answer: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  unit?: string | null;
}
