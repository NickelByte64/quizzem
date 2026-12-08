import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { type Knex } from 'knex';
import { KNEX_CONNECTION } from '~/core/db/knex.js';

/**
 * Closes the database last (savers flush in `beforeApplicationShutdown`).
 */
@Injectable()
export class DbCloser implements OnApplicationShutdown {
  constructor(@Inject(KNEX_CONNECTION) private readonly db: Knex) {}

  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
