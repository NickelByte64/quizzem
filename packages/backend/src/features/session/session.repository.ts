import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterKnex } from '@nestjs-cls/transactional-adapter-knex';
import { Injectable } from '@nestjs/common';
import { SESSIONS_TABLE } from '~/core/db/migrations/migrations/003_create-session.js';
import { CreateSessionModel } from '~/features/session/model/create-session.model.js';
import { SessionModel } from '~/features/session/model/session.model.js';

@Injectable()
export class SessionRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterKnex>,
  ) {}

  async create(model: CreateSessionModel): Promise<void> {
    await this.txHost.tx<SessionModel>(SESSIONS_TABLE).insert(model);
  }

  async find(): Promise<void> {}

  async delete(): Promise<void> {}
}
