import type { Knex } from 'knex';

/** Show-wide settings as JSON (the joker rule); missing = defaults. */
export async function up(db: Knex): Promise<void> {
  await db.schema.alterTable('shows', (t) => {
    t.text('settings_json');
  });
}

export async function down(db: Knex): Promise<void> {
  await db.schema.alterTable('shows', (t) => {
    t.dropColumn('settings_json');
  });
}
