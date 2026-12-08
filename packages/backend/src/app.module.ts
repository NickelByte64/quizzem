import { Module } from '@nestjs/common';
import { CoreModule } from '~/core/core.module.js';
import { FeaturesModule } from '~/features/features.module.js';

@Module({
  imports: [CoreModule, FeaturesModule],
})
export class AppModule {}
