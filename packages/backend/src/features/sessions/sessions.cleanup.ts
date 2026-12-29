import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { UseCls } from 'nestjs-cls';
import { SessionsService } from '~/features/sessions/sessions.service.js';

@Injectable()
export class SessionsCleanUp {
  constructor(private readonly sessionsService: SessionsService) {}

  @Cron(CronExpression.EVERY_HOUR)
  @UseCls()
  async cleanUpExpiredSessions(): Promise<void> {
    await this.sessionsService.deleteExpired();
  }
}
