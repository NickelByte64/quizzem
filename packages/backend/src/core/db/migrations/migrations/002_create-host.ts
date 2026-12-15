import { type Knex } from 'knex';

export const HOSTS_TABLE = 'hosts';

export async function up(db: Knex): Promise<void> {
  if (await db.schema.hasTable(HOSTS_TABLE)) return;

  await db.schema.createTable(HOSTS_TABLE, (t) => {
    t.uuid('id').defaultTo(db.fn.uuid()).primary();
    t.datetime('created_at').defaultTo(db.fn.now());
    t.datetime('updated_at').nullable();
    t.string('name', 255).unique().notNullable();
    // encrypted pin
    t.string('password', 255).notNullable();
  });
}

export async function down(db: Knex): Promise<void> {
  await db.schema.dropTableIfExists(HOSTS_TABLE);
}
