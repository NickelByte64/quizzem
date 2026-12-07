import { Global, Module } from '@nestjs/common';
import { KNEX, openDatabase } from '~/core/db/knex.js';

@Global()
@Module({
  providers: [
    {
      provide: KNEX,
      useFactory: async () => {
        return await openDatabase();
      },
    },
  ],
  exports: [KNEX],
})
export class DbModule {}
