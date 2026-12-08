import { Inject, Injectable } from '@nestjs/common';
import { type Knex } from 'knex';
import { KNEX_CONNECTION } from '~/core/db/knex.js';
import { SHOWS_TABLE } from '~/core/db/migrations/migrations/001_create_show.js';
import { CreateShowInputModel } from '~/features/shows/model/create-show-input.model.js';
import { ShowListItemModel } from '~/features/shows/model/show-list-item.model.js';
import { ShowModel } from '~/features/shows/model/show.model.js';

@Injectable()
export class ShowsRepository {
  constructor(@Inject(KNEX_CONNECTION) private readonly db: Knex) {}

  async list(): Promise<ShowListItemModel[]> {
    return await this.db<ShowListItemModel>(SHOWS_TABLE)
      .select('id', 'title', 'created_at', 'updated_at')
      .orderBy('created_at');
  }

  async create(dto: CreateShowInputModel): Promise<void> {
    return await this.db<ShowModel>(SHOWS_TABLE).insert({ title: dto.title });
  }
}
