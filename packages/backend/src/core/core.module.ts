import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ClsModule } from '~/core/cls/cls.module.js';
import { ConfigModule } from '~/core/config/config.module.js';
import { DbModule } from '~/core/db/db.module.js';
import { ErrorsModule } from '~/core/errors/errors.module.js';
import { LoggerModule } from '~/core/logger/logger.module.js';
import { ThrottlerModule } from '~/core/throttler/throttler.module.js';

@Module({
  imports: [
    ConfigModule,
    ClsModule,
    DbModule,
    LoggerModule,
    ThrottlerModule,
    ScheduleModule.forRoot(),
    ErrorsModule,
  ],
})
export class CoreModule {}
