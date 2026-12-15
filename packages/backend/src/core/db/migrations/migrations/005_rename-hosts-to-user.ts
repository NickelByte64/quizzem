import { type Knex } from 'knex';
import { HOSTS_TABLE } from '~/core/db/migrations/migrations/002_create-host.js';

export const USERS_TABLE = 'users';

export async function up(db: Knex): Promise<void> {
  await db.schema.renameTable(HOSTS_TABLE, USERS_TABLE);
}

export async function down(db: Knex): Promise<void> {
  await db.schema.renameTable(USERS_TABLE, HOSTS_TABLE);
}
