import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterKnex } from '@nestjs-cls/transactional-adapter-knex';
import { Injectable } from '@nestjs/common';
import { SESSIONS_TABLE } from '~/core/db/migrations/migrations/003_create-session.js';
import { USERS_TABLE } from '~/core/db/migrations/migrations/005_rename-hosts-to-user.js';
import { CreateSessionModel } from '~/features/session/model/create-session.model.js';
import { SessionUserModel } from '~/features/session/model/session-user.model.js';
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
  ): Promise<SessionUserModel | null> {
    const tx = this.txHost.tx;

    const row = await tx(`${SESSIONS_TABLE} as s`)
      .join(`${USERS_TABLE} as u`, 'u.id', 's.user_id')
      .where('s.token_hash', tokenHash)
      .andWhere('s.expires_at', '>', tx.fn.now())
      .first<SessionUserModel | undefined>({
        session_id: 's.id',
        session_created_at: 's.created_at',
        session_expires_at: 's.expires_at',
        user_id: 'u.id',
        user_name: 'u.name',
        user_created_at: 'u.created_at',
        user_updated_at: 'u.updated_at',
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
