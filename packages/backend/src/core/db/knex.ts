import { ConfigService } from '@nestjs/config';
import knex, { Knex } from 'knex';
import { Config } from '~/core/config/config.schema.js';
import { migrationSource } from '~/core/db/migrations/migration.js';

/** Nest token for the Knex instance. Only repositories use it. */
export const KNEX_CONNECTION = Symbol('KNEX');

function createKnex(configService: ConfigService<Config>): Knex {
  return knex({
    client: configService.getOrThrow('DB_CLIENT'),
    connection: {
      host: configService.getOrThrow('DB_HOST'),
      port: configService.getOrThrow('DB_PORT'),
      user: configService.getOrThrow('DB_USER'),
      password: configService.getOrThrow('DB_PASSWORD'),
      database: configService.getOrThrow('DB_NAME'),
    },
    searchPath: [configService.getOrThrow('DB_SCHEMA')],
  });
}

/**
 * Opens the database and brings its schema up to date (adopting databases from before Knex).
 */
export async function openDatabase(
  configService: ConfigService<Config>,
): Promise<Knex> {
  const db = createKnex(configService);
  await db.migrate.latest({ migrationSource });
  return db;
}
