import { Module } from '@nestjs/common';
import { TransactionalModule } from '~/core/cls/transactional.module.js';
import { ConfigModule } from '~/core/config/config.module.js';
import { DbModule } from '~/core/db/db.module.js';
import { LoggerModule } from '~/core/logger/logger.module.js';

@Module({
  imports: [ConfigModule, DbModule, LoggerModule, TransactionalModule],
})
export class CoreModule {}
