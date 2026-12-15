import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { UseCls } from 'nestjs-cls';
import { SessionService } from '~/features/session/session.service.js';

@Injectable()
export class SessionCleanUp {
  constructor(private readonly sessionService: SessionService) {}

  @Cron(CronExpression.EVERY_HOUR)
  @UseCls()
  async cleanUpExpiredSessions(): Promise<void> {
    await this.sessionService.deleteExpired();
  }
}
