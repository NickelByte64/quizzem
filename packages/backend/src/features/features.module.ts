import { Module } from '@nestjs/common';
import { AuthContextModule } from '~/features/auth-context/auth-context.module.js';
import { AuthModule } from '~/features/auth/auth.module.js';
import { QuestionsModule } from '~/features/questions/questions.module.js';
import { ShowsModule } from '~/features/shows/shows.module.js';
import { UsersModule } from '~/features/users/users.module.js';

@Module({
  imports: [
    AuthModule,
    AuthContextModule,
    UsersModule,
    ShowsModule,
    QuestionsModule,
  ],
})
export class FeaturesModule {}
