import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterKnex } from '@nestjs-cls/transactional-adapter-knex';
import { Injectable } from '@nestjs/common';
import { HOSTS_TABLE } from '~/core/db/migrations/migrations/002_create-host.js';
import { SESSIONS_TABLE } from '~/core/db/migrations/migrations/003_create-session.js';
import { CreateSessionModel } from '~/features/session/model/create-session.model.js';
import { SessionHostModel } from '~/features/session/model/session-host.model.js';
import { SessionModel } from '~/features/session/model/session.model.js';

@Injectable()
export class SessionRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterKnex>,
  ) {}

  async create(model: CreateSessionModel): Promise<void> {
    await this.txHost.tx<SessionModel>(SESSIONS_TABLE).insert(model);
  }

  async findValidByTokenHash(
    tokenHash: string,
  ): Promise<SessionHostModel | null> {
    const tx = this.txHost.tx;

    const row = await tx(`${SESSIONS_TABLE} as s`)
      .join(`${HOSTS_TABLE} as h`, 'h.id', 's.host_id')
      .where('s.token_hash', tokenHash)
      .andWhere('s.expires_at', '>', tx.fn.now())
      .first<SessionHostModel | undefined>({
        session_id: 's.id',
        session_created_at: 's.created_at',
        session_expires_at: 's.expires_at',
        host_id: 'h.id',
        host_name: 'h.name',
        host_created_at: 'h.created_at',
        host_updated_at: 'h.updated_at',
      });

    return row ?? null;
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await this.txHost
      .tx<SessionModel>(SESSIONS_TABLE)
      .where({ token_hash: tokenHash })
      .del();
  }

  async deleteExpired(): Promise<void> {
    const tx = this.txHost.tx;
    await tx<SessionModel>(SESSIONS_TABLE)
      .where('expires_at', '<=', tx.fn.now())
      .del();
  }
}
