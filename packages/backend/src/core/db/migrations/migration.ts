import { type Knex } from 'knex';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const migrationsDir = join(import.meta.dirname, 'migrations');

export const migrationSource: Knex.MigrationSource<string> = {
  getMigrations: async () => {
    const files = await readdir(migrationsDir, { withFileTypes: true });

    return files
      .filter((file) => file.isFile() && /\.js$/i.test(file.name))
      .map((file) => {
        return file.name;
      })
      .sort((a, b) => a.localeCompare(b));
  },
  getMigrationName: (name) => name,
  getMigration: async (name) => {
    const filePath = join(migrationsDir, name);
    const migration = await import(pathToFileURL(filePath).href);
    return migration;
  },
};
