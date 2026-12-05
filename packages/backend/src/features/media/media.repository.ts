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
  /** Pictures (JPEG, PNG, WebP) of at least `minBytes`. */
  abstract largeImages(minBytes: number): Promise<Media[]>;
  /** Points `id` at another stored file (a smaller copy of the same picture). */
  abstract replaceFile(id: string, file: Pick<Media, 'hash' | 'file' | 'mime' | 'size' | 'name'>): Promise<void>;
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
    return r && fromRow(r);
  }

  async largeImages(minBytes: number): Promise<Media[]> {
    const rows = await this.db('media').whereIn('mime', ['image/jpeg', 'image/png', 'image/webp']).andWhere('size', '>=', minBytes).orderBy('size', 'desc');
    return (rows as Row[]).map(fromRow);
  }

  async replaceFile(id: string, f: Pick<Media, 'hash' | 'file' | 'mime' | 'size' | 'name'>): Promise<void> {
    await this.db('media')
      .where({ id })
      .update({ hash: f.hash, file: f.file, mime: f.mime, size: f.size, name: f.name ?? null });
  }

  async setShow(ids: string[], showId: string): Promise<void> {
    if (ids.length) await this.db('media').whereIn('id', ids).update({ show_id: showId });
  }
}

const fromRow = (r: Row): Media => ({
  id: r.id as string,
  showId: (r.show_id as string | null) ?? undefined,
  hash: r.hash as string,
  file: r.file as string,
  mime: r.mime as string,
  size: Number(r.size),
  name: (r.name as string | null) ?? undefined,
});
