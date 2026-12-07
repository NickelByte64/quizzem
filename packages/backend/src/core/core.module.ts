import { Module } from '@nestjs/common';
import { DbModule } from '~/core/db/db.module.js';

@Module({
  imports: [DbModule],
})
export class CoreModule {}
