import { Module } from '@nestjs/common';
import { CoreModule } from './core/core.module.js';
import { CategoriesModule } from './features/categories/categories.module.js';
import { ArchiveModule } from './features/archive/archive.module.js';
import { MatchesModule } from './features/matches/matches.module.js';
import { MediaModule } from './features/media/media.module.js';
import { QuestionsModule } from './features/questions/questions.module.js';
import { ShowsModule } from './features/shows/shows.module.js';
import { TasksModule } from './features/tasks/tasks.module.js';

/** `core/` (shared infrastructure) + one module per feature. See planning/09-architecture.md. */
@Module({
  imports: [CoreModule, CategoriesModule, QuestionsModule, TasksModule, MediaModule, ShowsModule, ArchiveModule, MatchesModule],
})
export class AppModule {}
