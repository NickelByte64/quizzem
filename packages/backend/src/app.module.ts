import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { CoreModule } from '~/core/core.module.js';
import { DatabaseModule } from '~/database/database.module.js';
import { FeaturesModule } from '~/features/features.module.js';

@Module({
  imports: [CoreModule, DatabaseModule, FeaturesModule],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        transform: true,
        whitelist: true,
        transformOptions: { enableImplicitConversion: false },
      }),
    },
  ],
})
export class AppModule {}
