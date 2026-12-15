import { type Knex } from 'knex';
import { HOSTS_TABLE } from '~/core/db/migrations/migrations/002_create-host.js';
import { SESSIONS_TABLE } from '~/core/db/migrations/migrations/003_create-session.js';

export const USERS_TABLE = 'users';

export async function up(db: Knex): Promise<void> {
  await db.schema.renameTable(HOSTS_TABLE, USERS_TABLE);
  await db.schema.alterTable(SESSIONS_TABLE, (t) => {
    t.renameColumn('host_id', 'user_id');
  });
}

export async function down(db: Knex): Promise<void> {
  await db.schema.renameTable(USERS_TABLE, HOSTS_TABLE);
  await db.schema.alterTable(SESSIONS_TABLE, (t) => {
    t.renameColumn('user_id', 'host_id');
  });
}
