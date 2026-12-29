import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import knex, { type Knex } from 'knex';
import { Config } from '~/core/config/config.schema.js';

const logger = new Logger('DbModule');

/** Nest token for the Knex instance. Only repositories use it. */
export const KNEX_CONNECTION = Symbol('KNEX');

/**
 * Nest token for the migrations to run on startup. Provided outside of core
 * (see `DatabaseModule`), so core stays unaware of the schema's history.
 */
export const MIGRATION_SOURCE = Symbol('MIGRATION_SOURCE');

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
  migrationSource: Knex.MigrationSource<unknown>,
): Promise<Knex> {
  const db = createKnex(configService);

  logger.debug('Running database migrations...');

  try {
    const [batch, migrations]: [number, string[]] = await db.migrate.latest({
      migrationSource,
    });
    if (migrations.length === 0) {
      logger.debug('Database is already up to date.');
    } else {
      logger.debug(`Completed migration batch ${batch}`);
      migrations.forEach((name) => logger.debug(` - ${name}`));
    }

    return db;
  } catch (err) {
    logger.error('Database migration failed.', err);
    await db.destroy();
    throw err;
  }
}
