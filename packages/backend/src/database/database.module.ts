import { Global, Module } from '@nestjs/common';
import { MIGRATION_SOURCE } from '~/core/db/knex.js';
import { migrationSource } from '~/database/migrations/migration.js';

/**
 * Hands the app's migrations to core's `DbModule`, which runs them on startup.
 */
@Global()
@Module({
  providers: [{ provide: MIGRATION_SOURCE, useValue: migrationSource }],
  exports: [MIGRATION_SOURCE],
})
export class DatabaseModule {}
