import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { Global, Inject, Injectable, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import { dataDir } from './data-dir.js';
import { MatchRepository, MediaRepository, ShowRepository } from './repositories.js';
import { SqliteMatchRepository, SqliteMediaRepository, SqliteShowRepository } from './sqlite-repositories.js';
import { SQLITE, openDatabase } from './sqlite.js';

/** Closes the database last (savers flush in `beforeApplicationShutdown`). */
@Injectable()
class DatabaseCloser implements OnApplicationShutdown {
  constructor(@Inject(SQLITE) private readonly db: DatabaseSync) {}

  onApplicationShutdown(): void {
    if (this.db.isOpen) this.db.close();
  }
}

@Global()
@Module({
  providers: [
    {
      provide: SQLITE,
      useFactory: () => {
        const path = process.env.QUIZZEM_DB ?? join(dataDir(), 'quizzem.db');
        new Logger('Database').log(`Using ${path}`);
        return openDatabase(path);
      },
    },
    DatabaseCloser,
    { provide: ShowRepository, useClass: SqliteShowRepository },
    { provide: MatchRepository, useClass: SqliteMatchRepository },
    { provide: MediaRepository, useClass: SqliteMediaRepository },
  ],
  exports: [ShowRepository, MatchRepository, MediaRepository],
})
export class DbModule {}
