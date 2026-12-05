import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { KNEX } from '../../core/db/knex.js';

/** An uploaded file. `file` is the name in the MediaStore. */
export interface Media {
  id: string;
  showId?: string;
  hash: string;
  file: string;
  mime: string;
  size: number;
  name?: string;
}

/** Storage interface; abstract class so it doubles as the Nest DI token. */
export abstract class MediaRepository {
  abstract create(media: Omit<Media, 'id'>): Promise<Media>;
  abstract get(id: string): Promise<Media | undefined>;
  abstract setShow(ids: string[], showId: string): Promise<void>;
}

type Row = Record<string, unknown>;

/** SQLite or Postgres via Knex. */
@Injectable()
export class KnexMediaRepository extends MediaRepository {
  constructor(@Inject(KNEX) private readonly db: Knex) {
    super();
  }

  async create(media: Omit<Media, 'id'>): Promise<Media> {
    const row: Media = { id: randomUUID(), ...media };
    await this.db('media').insert({
      id: row.id,
      show_id: row.showId ?? null,
      hash: row.hash,
      file: row.file,
      mime: row.mime,
      size: row.size,
      name: row.name ?? null,
      created_at: Date.now(),
    });
    return row;
  }

  async get(id: string): Promise<Media | undefined> {
    const r = await this.db('media').where({ id }).first<Row | undefined>();
    return (
      r && {
        id: r.id as string,
        showId: (r.show_id as string | null) ?? undefined,
        hash: r.hash as string,
        file: r.file as string,
        mime: r.mime as string,
        size: Number(r.size),
        name: (r.name as string | null) ?? undefined,
      }
    );
  }

  async setShow(ids: string[], showId: string): Promise<void> {
    if (ids.length) await this.db('media').whereIn('id', ids).update({ show_id: showId });
  }
}
