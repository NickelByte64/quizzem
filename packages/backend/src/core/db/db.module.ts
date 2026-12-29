import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Knex } from 'knex';
import { Config } from '~/core/config/config.schema.js';
import { DbCloser } from '~/core/db/db.closer.js';
import {
  KNEX_CONNECTION,
  MIGRATION_SOURCE,
  openDatabase,
} from '~/core/db/knex.js';

@Global()
@Module({
  providers: [
    {
      inject: [ConfigService, MIGRATION_SOURCE],
      provide: KNEX_CONNECTION,
      useFactory: async (
        configService: ConfigService<Config>,
        migrationSource: Knex.MigrationSource<unknown>,
      ) => {
        return await openDatabase(configService, migrationSource);
      },
    },
    DbCloser,
  ],
  exports: [KNEX_CONNECTION],
})
export class DbModule {}
