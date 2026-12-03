import { Module } from '@nestjs/common';
import { EnvConfigModule } from 'src/core/config/env-config/env-config.module';
import { LoggerModule } from 'src/core/config/logger/logger.module';
import { DbModule } from 'src/core/db/db.module';
import { GameModule } from 'src/features/game/game.module';
import { QuestionModule } from 'src/features/question/question.module';

@Module({
  imports: [
    EnvConfigModule,
    LoggerModule,
    DbModule,
    QuestionModule,
    GameModule,
  ],
})
export class AppModule {}
