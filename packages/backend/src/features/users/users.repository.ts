import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterKnex } from '@nestjs-cls/transactional-adapter-knex';
import { Injectable } from '@nestjs/common';
import { type UUID } from 'node:crypto';
import { UsersConstants } from '~/features/users/users.constants.js';
import { CreateUserModel } from '~/features/users/model/create-user.model.js';
import { UserModel } from '~/features/users/model/user.model.js';

@Injectable()
export class UsersRepository {
  constructor(
    private readonly txUser: TransactionHost<TransactionalAdapterKnex>,
  ) {}

  async create(model: CreateUserModel): Promise<UserModel | null> {
    const [user] = await this.txUser
      .tx<UserModel>(UsersConstants.table)
      .insert(model)
      .onConflict()
      .ignore()
      .returning('*');
    return user ?? null;
  }

  async findByName(name: string): Promise<UserModel | null> {
    const user = await this.txUser
      .tx<UserModel>(UsersConstants.table)
      .whereRaw('lower(name) = lower(?)', [name])
      .first();
    return user ?? null;
  }

  async findById(id: UUID): Promise<UserModel | null> {
    const user = await this.txUser
      .tx<UserModel>(UsersConstants.table)
      .where({ id })
      .first();
    return user ?? null;
  }
}
