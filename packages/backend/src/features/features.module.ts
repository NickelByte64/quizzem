import { Module } from '@nestjs/common';
import { ShowsModule } from '~/features/shows/shows.module.js';

@Module({
  imports: [ShowsModule],
})
export class FeaturesModule {}
