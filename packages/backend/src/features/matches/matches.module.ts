import { Module } from '@nestjs/common';
import { ShowsModule } from '../shows/shows.module.js';
import { HistoryController } from './history.controller.js';
import { MatchRepository, SqliteMatchRepository } from './match.repository.js';
import { MatchService } from './match.service.js';
import { ShowGateway } from './show.gateway.js';
import { ShowService } from './show.service.js';

/** The live match (rules in memory, WebSocket gateway, saving) and past matches. Plays shows from the shows feature. */
@Module({
  imports: [ShowsModule],
  controllers: [HistoryController],
  providers: [{ provide: MatchRepository, useClass: SqliteMatchRepository }, ShowService, MatchService, ShowGateway],
})
export class MatchesModule {}
