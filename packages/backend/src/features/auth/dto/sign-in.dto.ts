import { IsString, Length } from 'class-validator';

export class SignInDto {
  @IsString()
  @Length(1, 255)
  name: string;

  @IsString()
  password: string;
}
