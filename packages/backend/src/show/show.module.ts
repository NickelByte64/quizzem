import { Module } from '@nestjs/common';
import { MatchService } from './match.service.js';
import { ShowGateway } from './show.gateway.js';
import { ShowService } from './show.service.js';

@Module({
  providers: [ShowService, MatchService, ShowGateway],
  exports: [MatchService],
})
export class ShowModule {}
