import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { GameStateEnum } from 'src/features/game/model/game-state.model';
import { GameModel } from 'src/features/game/model/game.model';
import { QuestionModel } from 'src/features/question/model/question.model';
import { DataSource, Repository } from 'typeorm';

@Injectable()
export class QuestionSeedService {
  constructor(
    @InjectRepository(QuestionModel)
    private readonly questionRepository: Repository<QuestionModel>,
    private readonly dataSource: DataSource,
    private readonly logger: Logger,
  ) {}

  async seedQuestions(): Promise<void> {
    const existingQuestions = await this.questionRepository.find();
    if (existingQuestions.length > 0) {
      this.logger.debug(
        'Questions already seeded. Skipping seeding.',
        QuestionSeedService.name,
      );
      return;
    }

    this.logger.debug('Seeding questions.', QuestionSeedService.name);
    await this.dataSource.transaction(async (manager) => {
      for (const questionData of this.QUESTION_SEED_DATA) {
        const question = this.questionRepository.create(questionData);
        const randomDate = this.setRandomDateNotOlderThan90Days();
        question.createdAt = randomDate;
        question.updatedAt = randomDate;
        await manager.save(question);
      }
    });
    this.logger.debug('Done seeding questions.', QuestionSeedService.name);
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
