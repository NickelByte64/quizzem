import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterKnex } from '@nestjs-cls/transactional-adapter-knex';
import { Injectable } from '@nestjs/common';
import { HOSTS_TABLE } from '~/core/db/migrations/migrations/002_create-host.js';
import { CreateHostModel } from '~/features/hosts/model/create-host.model.js';
import { HostModel } from '~/features/hosts/model/host.model.js';

@Injectable()
export class HostsRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterKnex>,
  ) {}

  async create(model: CreateHostModel): Promise<HostModel> {
    const [host] = await this.txHost
      .tx<HostModel>(HOSTS_TABLE)
      .insert(model)
      .returning('*');
    return host;
  }

  async findByName(name: string): Promise<HostModel | null> {
    const host = await this.txHost
      .tx<HostModel>(HOSTS_TABLE)
      .where({ name })
      .first();
    return host ?? null;
  }
}
