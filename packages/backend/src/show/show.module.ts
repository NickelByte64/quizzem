import { Module } from '@nestjs/common';
import { SHOW_CONFIG, loadShowConfig } from './show.config.js';
import { ShowGateway } from './show.gateway.js';
import { ShowService } from './show.service.js';

@Module({
  providers: [{ provide: SHOW_CONFIG, useFactory: loadShowConfig }, ShowService, ShowGateway],
})
export class ShowModule {}
