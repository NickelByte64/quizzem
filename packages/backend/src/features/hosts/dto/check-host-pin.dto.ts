import { IsString, Length, Matches } from 'class-validator';

export class CheckHostPinDto {
  @IsString()
  @Length(1, 255)
  name: string;

  @IsString()
  @Length(6)
  @Matches(/^\d*$/, {
    message: 'PIN must contain only numbers',
  })
  pin: string;
}
