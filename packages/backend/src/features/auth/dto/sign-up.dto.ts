import { IsString, Length, Matches } from 'class-validator';
import { NormalizeName } from '~/features/hosts/decorator/normalize-name.decorator.js';

export class SignUpDto {
  @IsString()
  @Length(1, 255)
  @NormalizeName()
  name: string;

  @IsString()
  @Length(8, 72)
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>_\-+=/\\[\]~`]).+$/,
    {
      message:
        'Password must contain at least one lowercase letter, one uppercase letter, one number and one special character.',
    },
  )
  password: string;
}
