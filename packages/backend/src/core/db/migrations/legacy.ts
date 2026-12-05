import type { Knex } from 'knex';

/**
 * SQLite databases from before Knex (app versions up to step 09) track their schema in `schema_migrations`.
 * Brings them to the last pre-Knex schema (v4, or v5 if already there), then hands over to Knex:
 * migrations 001/002 see their tables exist and only get recorded.
 */
const LEGACY: Record<number, string[]> = {
  2: ['ALTER TABLE shows ADD COLUMN deleted_at INTEGER'],
  3: [
    `CREATE TABLE media (id TEXT PRIMARY KEY, show_id TEXT, hash TEXT NOT NULL, file TEXT NOT NULL,
      mime TEXT NOT NULL, size INTEGER NOT NULL, name TEXT, created_at INTEGER NOT NULL)`,
  ],
  4: ['ALTER TABLE matches ADD COLUMN winner_team_id TEXT', 'ALTER TABLE matches ADD COLUMN summary_json TEXT'],
};

export async function adoptLegacySqlite(db: Knex): Promise<void> {
  if (!(await db.schema.hasTable('schema_migrations'))) return;
  await db.transaction(async (trx) => {
    const applied = new Set((await trx('schema_migrations').pluck<number[]>('version')).map(Number));
    for (const [version, statements] of Object.entries(LEGACY)) {
      if (applied.has(Number(version))) continue;
      for (const sql of statements) await trx.raw(sql);
    }
    await trx.schema.dropTable('schema_migrations');
  });
}
