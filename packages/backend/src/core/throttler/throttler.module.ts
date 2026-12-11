import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule as NestThrottlerModule } from '@nestjs/throttler';
import { ThrottlerGuard } from '~/core/throttler/throttler.guard.js';
import { ThrottlerUtils } from '~/core/throttler/throttler.utils.js';

@Module({
  imports: [NestThrottlerModule.forRoot(ThrottlerUtils.initOptions())],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class ThrottlerModule {}
