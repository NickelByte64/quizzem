import { Inject, Injectable } from '@nestjs/common';
import { type Knex } from 'knex';
import { KNEX_CONNECTION } from '~/core/db/knex.js';
import { HOSTS_TABLE } from '~/core/db/migrations/migrations/002_create-host.js';
import { CreateHostModel } from '~/features/hosts/model/create-host.model.js';
import { HostModel } from '~/features/hosts/model/host.model.js';

@Injectable()
export class HostsRepository {
  constructor(@Inject(KNEX_CONNECTION) private readonly db: Knex) {}

  async create(host: CreateHostModel): Promise<void> {
    return await this.db<HostModel>(HOSTS_TABLE).insert(host);
  }

  async findByName(name: string): Promise<HostModel | null> {
    const host = await this.db<HostModel>(HOSTS_TABLE)
      .select('*')
      .where({ name })
      .first();

    return host ?? null;
  }
}
