import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Config } from '~/core/config/config.schema.js';
import { DbCloser } from '~/core/db/db.closer.js';
import { KNEX_CONNECTION, openDatabase } from '~/core/db/knex.js';

@Global()
@Module({
  providers: [
    {
      inject: [ConfigService],
      provide: KNEX_CONNECTION,
      useFactory: async (configService: ConfigService<Config>) => {
        return await openDatabase(configService);
      },
    },
    DbCloser,
  ],
  exports: [KNEX_CONNECTION],
})
export class DbModule {}
