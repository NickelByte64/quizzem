import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterKnex } from '@nestjs-cls/transactional-adapter-knex';
import { Injectable } from '@nestjs/common';
import { CreateSessionModel } from '~/features/sessions/model/create-session.model.js';
import { SessionUserModel } from '~/features/sessions/model/session-user.model.js';
import { SessionModel } from '~/features/sessions/model/session.model.js';
import { SessionsConstants } from '~/features/sessions/sessions.constants.js';
import { UsersConstants } from '~/features/users/users.constants.js';

@Injectable()
export class SessionsRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterKnex>,
  ) {}

  async create(model: CreateSessionModel): Promise<void> {
    await this.txHost.tx<SessionModel>(SessionsConstants.table).insert(model);
  }

  async findValidByTokenHash(
    tokenHash: string,
  ): Promise<SessionUserModel | null> {
    const tx = this.txHost.tx;

    const row = await tx(`${SessionsConstants.table} as s`)
      .join(`${UsersConstants.table} as u`, 'u.id', 's.user_id')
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
      .tx<SessionModel>(SessionsConstants.table)
      .where({ token_hash: tokenHash })
      .del();
  }

  async deleteExpired(): Promise<void> {
    const tx = this.txHost.tx;
    await tx<SessionModel>(SessionsConstants.table)
      .where('expires_at', '<=', tx.fn.now())
      .del();
  }
}
