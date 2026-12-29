import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { CoreModule } from '~/core/core.module.js';
import { QuizzemErrors } from '~/core/errors/quizzem-errors.js';
import { ValidationUtils } from '~/core/errors/validation.utils.js';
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
        exceptionFactory: (errors) => {
          const { path, message } = ValidationUtils.firstError(errors);
          return QuizzemErrors.invalid(message, path);
        },
      }),
    },
  ],
})
export class AppModule {}
