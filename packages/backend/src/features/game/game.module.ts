import { Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EnvConfigService } from 'src/core/config/env-config/env-config.service';
import { GameController } from 'src/features/game/api/game.controller';
import { GameModel } from 'src/features/game/model/game.model';
import { GameSeedService } from 'src/features/game/service/game.seed';
import { GameService } from 'src/features/game/service/game.service';

@Module({
  imports: [TypeOrmModule.forFeature([GameModel])],
  controllers: [GameController],
  providers: [GameService, GameSeedService],
})
export class GameModule implements OnModuleInit {
  constructor(
    private readonly gameSeedService: GameSeedService,
    private readonly envConfigService: EnvConfigService,
  ) {}

  async onModuleInit() {
    if (this.envConfigService.isDevelopment()) {
      await this.gameSeedService.seedGames();
    }
  }
}
