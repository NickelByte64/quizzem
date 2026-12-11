import { ClsPluginTransactional } from '@nestjs-cls/transactional';
import { TransactionalAdapterKnex } from '@nestjs-cls/transactional-adapter-knex';
import { Module } from '@nestjs/common';
import { ClsModule as NestClsModule } from 'nestjs-cls';
import { DbModule } from '~/core/db/db.module.js';
import { KNEX_CONNECTION } from '~/core/db/knex.js';

@Module({
  imports: [
    NestClsModule.forRoot({
      global: true,
      middleware: { mount: false },
      plugins: [
        new ClsPluginTransactional({
          imports: [DbModule],
          adapter: new TransactionalAdapterKnex({
            knexInstanceToken: KNEX_CONNECTION,
          }),
        }),
      ],
    }),
  ],
})
export class ClsModule {}
