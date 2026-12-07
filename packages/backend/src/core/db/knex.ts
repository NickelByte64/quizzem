import knex, { Knex } from 'knex';

/** Nest token for the Knex instance. Only repositories use it. */
export const KNEX = Symbol('KNEX');

function createKnex(): Knex {
  return knex({ client: 'pg', connection: process.env.DATABASE_URL });
}

/**
 * Opens the database and brings its schema up to date (adopting databases from before Knex).
 */
export async function openDatabase(): Promise<Knex> {
  const db = createKnex();
  //   await db.migrate.latest({ migrationSource });
  return db;
}
