import { join } from 'node:path';
import { Global, Inject, Injectable, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import type { Knex } from 'knex';
import { dataDir } from './data-dir.js';
import { KNEX, dbConfig, openDatabase } from './knex.js';

/** Closes the database last (savers flush in `beforeApplicationShutdown`). */
@Injectable()
class DatabaseCloser implements OnApplicationShutdown {
  constructor(@Inject(KNEX) private readonly db: Knex) {}

  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}

/** The database (Knex: SQLite file, or Postgres with `DATABASE_URL`), for the repositories of every feature. */
@Global()
@Module({
  providers: [
    {
      provide: KNEX,
      useFactory: async () => {
        const config = dbConfig(process.env.QUIZZEM_DB ?? join(dataDir(), 'quizzem.db'));
        new Logger('Database').log('postgres' in config ? 'Using Postgres (DATABASE_URL)' : `Using ${config.sqlite}`);
        return openDatabase(config);
      },
    },
    DatabaseCloser,
  ],
  exports: [KNEX],
})
export class DbModule {}
