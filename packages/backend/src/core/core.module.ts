import { Module } from '@nestjs/common';
import { ConfigModule } from '~/core/config/config.module.js';
import { DbModule } from '~/core/db/db.module.js';

@Module({
  imports: [ConfigModule, DbModule],
})
export class CoreModule {}
