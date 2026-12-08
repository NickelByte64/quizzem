import { type Knex } from 'knex';
import { MigrationUtils } from '~/core/db/migrations/migration.utils.js';

export const SHOWS_TABLE = 'shows';

export async function up(db: Knex): Promise<void> {
  if (await db.schema.hasTable(SHOWS_TABLE)) return;

  await db.schema.createTable(SHOWS_TABLE, (t) => {
    MigrationUtils.addQuizzemColumns(db, t);
    t.string('title', 255).notNullable();
  });
}

export async function down(db: Knex): Promise<void> {
  await db.schema.dropTableIfExists(SHOWS_TABLE);
}
