import type { Knex } from 'knex';
import * as core from './001-core.js';
import * as library from './002-library.js';
import * as categories from './003-categories.js';
import * as showSettings from './004-show-settings.js';

interface Migration {
  up(db: Knex): Promise<void>;
  down(db: Knex): Promise<void>;
}

/**
 * Append-only: never edit a migration that shipped, add a new one.
 * Use Knex's schema builder (works on SQLite and Postgres). Listed in code, not read from a folder,
 * so they are part of the one-file app.
 */
const MIGRATIONS: [string, Migration][] = [
  ['001-core', core],
  ['002-library', library],
  ['003-categories', categories],
  ['004-show-settings', showSettings],
];

export const MIGRATION_NAMES = MIGRATIONS.map(([name]) => name);

export const migrationSource: Knex.MigrationSource<string> = {
  getMigrations: async () => MIGRATION_NAMES,
  getMigrationName: (name) => name,
  getMigration: async (name) => MIGRATIONS.find(([n]) => n === name)![1],
};
