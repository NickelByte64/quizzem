import { Inject, Injectable } from '@nestjs/common';
import { type Knex } from 'knex';
import { KNEX_CONNECTION } from '~/core/db/knex.js';

@Injectable()
export class ShowsRepository {
  constructor(@Inject(KNEX_CONNECTION) private readonly db: Knex) {}
}
