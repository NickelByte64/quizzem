import { type Knex } from 'knex';
import { HOSTS_TABLE } from '~/core/db/migrations/migrations/002_create-host.js';

export const SESSIONS_TABLE = 'sessions';

export async function up(db: Knex): Promise<void> {
  if (await db.schema.hasTable(SESSIONS_TABLE)) return;

  await db.schema.createTable(SESSIONS_TABLE, (t) => {
    t.uuid('id').defaultTo(db.fn.uuid()).primary();
    t.dateTime('created_at').defaultTo(db.fn.now());
    t.uuid('host_id')
      .notNullable()
      .references('id')
      .inTable(HOSTS_TABLE)
      .onDelete('CASCADE')
      .index();
    // sha256 hex = 64 chars
    t.string('token_hash', 64).unique().notNullable();
    t.dateTime('expires_at').notNullable();
  });
}

export async function down(db: Knex): Promise<void> {
  await db.schema.dropTableIfExists(SESSIONS_TABLE);
}
