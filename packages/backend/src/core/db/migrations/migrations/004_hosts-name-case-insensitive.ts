import { type Knex } from 'knex';
import { HOSTS_TABLE } from '~/core/db/migrations/migrations/002_create-host.js';

const INDEX = 'hosts_name_lower_unique';

export async function up(db: Knex): Promise<void> {
  await db.schema.alterTable(HOSTS_TABLE, (t) => t.dropUnique(['name']));
  await db.raw(`CREATE UNIQUE INDEX ${INDEX} ON ${HOSTS_TABLE} (lower(name))`);
}

export async function down(db: Knex): Promise<void> {
  await db.raw(`DROP INDEX IF EXISTS ${INDEX}`);
  await db.schema.alterTable(HOSTS_TABLE, (t) => t.unique(['name']));
}
