import { Controller, Get } from '@nestjs/common';

@Controller('game-player')
export class GamePlayerController {
  @Get('games/:id')
  async getGameById() {}
}
