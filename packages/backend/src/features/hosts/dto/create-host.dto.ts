import {
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateHostDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsString()
  @Length(6)
  @Matches(/^\d*$/, {
    message: 'PIN must contain only numbers',
  })
  pin: string;
}
