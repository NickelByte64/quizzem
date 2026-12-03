import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { GameStateEnum } from 'src/features/game/model/game-state.model';
import { GameModel } from 'src/features/game/model/game.model';
import { DataSource, Repository } from 'typeorm';

@Injectable()
export class GameSeedService {
  constructor(
    @InjectRepository(GameModel)
    private readonly gameRepository: Repository<GameModel>,
    private readonly dataSource: DataSource,
    private readonly logger: Logger,
  ) {}

  async seedGames(): Promise<void> {
    const existingGames = await this.gameRepository.find();
    if (existingGames.length > 0) {
      this.logger.debug(
        'Games already seeded. Skipping seeding.',
        GameSeedService.name,
      );
      return;
    }

    this.logger.debug('Seeding games.', GameSeedService.name);
    await this.dataSource.transaction(async (manager) => {
      for (const gameData of this.GAME_SEED_DATA) {
        const game = this.gameRepository.create(gameData);
        const randomDate = this.setRandomDateNotOlderThan90Days();
        game.createdAt = randomDate;
        game.updatedAt = randomDate;
        await manager.save(game);
      }
    });
    this.logger.debug('Done seeding games.', GameSeedService.name);
  }

  private setRandomDateNotOlderThan90Days(): Date {
    const now = new Date();
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(now.getDate() - 90);
    const randomTime =
      Math.random() * (now.getTime() - ninetyDaysAgo.getTime()) +
      ninetyDaysAgo.getTime();
    return new Date(randomTime);
  }

  private readonly GAME_SEED_DATA: GameModel[] = [
    {
      id: '077ea106-67cb-4173-8e26-9bd1eb4f1776',
      state: GameStateEnum.DRAFT,
      createdAt: new Date(),
      updatedAt: new Date(),
      title: 'The Dinosaur Project',
      description: null,
      questions: [],
    },
    {
      id: '4b4ca3d5-5d2c-4c93-b6de-24e33594626d',
      state: GameStateEnum.DRAFT,
      createdAt: new Date(),
      updatedAt: new Date(),
      title: 'Revenge of the Green Dragons',
      description: null,
      questions: [],
    },
    {
      id: 'bcac759f-e464-412b-9504-23bf325548b9',
      state: GameStateEnum.DRAFT,
      createdAt: new Date(),
      updatedAt: new Date(),
      title: 'Down Twisted',
      description: null,
      questions: [],
    },
    {
      id: 'bd65d2b0-45ff-46b3-8530-cf14d42e4820',
      state: GameStateEnum.DRAFT,
      createdAt: new Date(),
      updatedAt: new Date(),
      title: 'Cockfighter',
      description: null,
      questions: [],
    },
    {
      id: 'd740acc0-b622-49d1-a852-d33231212b68',
      state: GameStateEnum.DRAFT,
      createdAt: new Date(),
      updatedAt: new Date(),
      title: 'The Normal Heart',
      description: null,
      questions: [],
    },
  ];
}
