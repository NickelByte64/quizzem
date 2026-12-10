import { IsString, Length, Matches, MinLength } from 'class-validator';

export class SignUpDto {
  @IsString()
  @Length(1, 255)
  name: string;

  @IsString()
  @MinLength(8)
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>_\-+=/\\[\]~`]).+$/,
    {
      message:
        'Password must contain at least one lowercase letter, one uppercase letter, one number and one special character.',
    },
  )
  password: string;
}
