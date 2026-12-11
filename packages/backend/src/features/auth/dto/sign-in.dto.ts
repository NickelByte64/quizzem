import { IsString, Length } from 'class-validator';
import { NormalizeName } from '~/features/hosts/decorator/normalize-name.decorator.js';

export class SignInDto {
  @IsString()
  @Length(1, 255)
  @NormalizeName()
  name: string;

  @IsString()
  @Length(8, 72)
  password: string;
}
