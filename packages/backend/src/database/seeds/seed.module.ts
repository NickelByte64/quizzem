import { Module } from '@nestjs/common';
import { ConfigModule } from '~/core/config/config.module.js';
import { DbModule } from '~/core/db/db.module.js';
import { DatabaseModule } from '~/database/database.module.js';

@Module({
  imports: [ConfigModule, DatabaseModule, DbModule],
})
export class SeedModule {}
