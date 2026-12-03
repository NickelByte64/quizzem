import { Module } from '@nestjs/common';
import { GamePlayerController } from 'src/features/game-player/game-player.controller';
import { GamePlayerService } from 'src/features/game-player/game-player.service';

@Module({
  controllers: [GamePlayerController],
  providers: [GamePlayerService],
})
export class GamePlayerModule {}
