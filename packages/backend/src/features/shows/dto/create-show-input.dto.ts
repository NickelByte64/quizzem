import { IsString, Length } from 'class-validator';

export class CreateShowInputDto {
  @IsString()
  @Length(1, 255)
  title: string;
  //   teams: ShowTeam[];
  //   games: GameDef[];
  //   joker: JokerSetting;
}
