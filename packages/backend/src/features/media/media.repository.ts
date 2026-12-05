import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { Inject, Injectable } from '@nestjs/common';
import { SQLITE } from '../../core/db/sqlite.js';
import { transaction } from '../../core/db/transaction.js';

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

/** Storage interface; abstract class so it doubles as the Nest DI token. Async so a Postgres version fits. */
export abstract class MediaRepository {
  abstract create(media: Omit<Media, 'id'>): Promise<Media>;
  abstract get(id: string): Promise<Media | undefined>;
  abstract setShow(ids: string[], showId: string): Promise<void>;
}

@Injectable()
export class SqliteMediaRepository extends MediaRepository {
  constructor(@Inject(SQLITE) private readonly db: DatabaseSync) {
    super();
  }

  async create(media: Omit<Media, 'id'>): Promise<Media> {
    const row: Media = { id: randomUUID(), ...media };
    this.db
      .prepare('INSERT INTO media (id, show_id, hash, file, mime, size, name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(row.id, row.showId ?? null, row.hash, row.file, row.mime, row.size, row.name ?? null, Date.now());
    return row;
  }

  async get(id: string): Promise<Media | undefined> {
    const r = this.db.prepare('SELECT * FROM media WHERE id = ?').get(id);
    return (
      r && {
        id: r.id as string,
        showId: (r.show_id as string | null) ?? undefined,
        hash: r.hash as string,
        file: r.file as string,
        mime: r.mime as string,
        size: r.size as number,
        name: (r.name as string | null) ?? undefined,
      }
    );
  }

  async setShow(ids: string[], showId: string): Promise<void> {
    const stmt = this.db.prepare('UPDATE media SET show_id = ? WHERE id = ?');
    transaction(this.db, () => ids.forEach((id) => stmt.run(showId, id)));
  }
}
