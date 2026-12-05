import type { Knex } from 'knex';

/**
 * Shows, teams, games, matches, media. Times are epoch ms (BIGINT: too big for INTEGER in Postgres), JSON as TEXT.
 * A SQLite database from before Knex already has these tables (see legacy.ts): then nothing to do.
 */
export async function up(db: Knex): Promise<void> {
  if (await db.schema.hasTable('shows')) return;
  await db.schema.createTable('shows', (t) => {
    t.string('id', 64).primary();
    t.text('title').notNullable();
    t.bigInteger('created_at').notNullable();
    t.bigInteger('updated_at').notNullable();
    // Deleted shows are only hidden: ended matches still reference them.
    t.bigInteger('deleted_at');
  });
  await db.schema.createTable('teams', (t) => {
    t.string('show_id', 64).notNullable().references('id').inTable('shows').onDelete('CASCADE');
    t.string('id', 64).notNullable();
    t.integer('position').notNullable();
    t.text('name').notNullable();
    t.string('color', 16).notNullable();
    t.primary(['show_id', 'id']);
  });
  await db.schema.createTable('games', (t) => {
    t.string('id', 64).primary();
    t.string('show_id', 64).notNullable().references('id').inTable('shows').onDelete('CASCADE');
    t.integer('position').notNullable();
    t.text('title').notNullable();
    t.text('description');
    t.string('type', 32).notNullable().defaultTo('buzzer');
    t.text('config_json').notNullable().defaultTo('{}');
    t.index(['show_id', 'position'], 'games_show');
  });
  await db.schema.createTable('matches', (t) => {
    t.string('id', 64).primary();
    t.string('show_id', 64).notNullable().references('id').inTable('shows');
    t.text('state_json').notNullable();
    t.bigInteger('started_at').notNullable();
    t.bigInteger('updated_at').notNullable();
    t.bigInteger('ended_at');
    // Filled when a match ends, so the history list doesn't parse every state.
    t.string('winner_team_id', 64);
    t.text('summary_json');
    t.index(['ended_at', 'updated_at'], 'matches_open');
  });
  // Uploaded files. The same file (hash) is stored once on disk but can have several rows.
  await db.schema.createTable('media', (t) => {
    t.string('id', 64).primary();
    t.string('show_id', 64);
    t.string('hash', 64).notNullable();
    t.string('file', 128).notNullable();
    t.string('mime', 128).notNullable();
    t.bigInteger('size').notNullable();
    t.text('name');
    t.bigInteger('created_at').notNullable();
  });
}

export async function down(db: Knex): Promise<void> {
  for (const table of ['media', 'matches', 'games', 'teams', 'shows']) await db.schema.dropTableIfExists(table);
}
