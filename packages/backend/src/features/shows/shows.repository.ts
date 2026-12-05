import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { Inject, Injectable } from '@nestjs/common';
import type { GameType, ShowTeam } from '@quizzem/shared';
import { SQLITE } from '../../core/db/sqlite.js';
import { transaction } from '../../core/db/transaction.js';

/** A game as stored: its config references library items (`questionIds`, `taskId`) instead of holding them. */
export interface StoredGame {
  id?: string;
  title: string;
  description?: string;
  type: GameType;
  config: Record<string, unknown>;
}

export interface NewShow {
  title: string;
  teams: ShowTeam[];
  /** `id` keeps a game's id on update (if it belongs to the show). */
  games: StoredGame[];
}

export interface StoredShow extends NewShow {
  id: string;
  updatedAt: number;
  games: (StoredGame & { id: string })[];
}

/** Storage interface; abstract class so it doubles as the Nest DI token. Async so a Postgres version fits. */
export abstract class ShowRepository {
  abstract create(show: NewShow): Promise<StoredShow>;
  abstract get(id: string): Promise<StoredShow | undefined>;
  /** Oldest first; without deleted shows. */
  abstract list(): Promise<{ id: string; title: string; games: number; updatedAt: number }[]>;
  /** Replaces title, teams and games. undefined if the show doesn't exist. */
  abstract update(id: string, show: NewShow): Promise<StoredShow | undefined>;
  /** Hides the show; matches played with it stay in history. */
  abstract delete(id: string): Promise<boolean>;
}

@Injectable()
export class SqliteShowRepository extends ShowRepository {
  constructor(@Inject(SQLITE) private readonly db: DatabaseSync) {
    super();
  }

  async create(show: NewShow): Promise<StoredShow> {
    const id = randomUUID();
    const now = Date.now();
    transaction(this.db, () => {
      this.db.prepare('INSERT INTO shows (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)').run(id, show.title, now, now);
      this.insertParts(id, show, new Set());
    });
    return (await this.get(id))!;
  }

  async update(id: string, show: NewShow): Promise<StoredShow | undefined> {
    const updated = transaction(this.db, () => {
      const res = this.db
        .prepare('UPDATE shows SET title = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(show.title, Date.now(), id);
      if (res.changes === 0) return false;
      const own = new Set(this.db.prepare('SELECT id FROM games WHERE show_id = ?').all(id).map((r) => r.id as string));
      this.db.prepare('DELETE FROM teams WHERE show_id = ?').run(id);
      this.db.prepare('DELETE FROM games WHERE show_id = ?').run(id);
      this.insertParts(id, show, own);
      return true;
    });
    return updated ? this.get(id) : undefined;
  }

  async delete(id: string): Promise<boolean> {
    const res = this.db.prepare('UPDATE shows SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL').run(Date.now(), id);
    return res.changes > 0;
  }

  /** Teams and games of a show. Game ids are kept only if they already belong to it (`own`). */
  private insertParts(showId: string, show: NewShow, own: Set<string>): void {
    const team = this.db.prepare('INSERT INTO teams (show_id, id, position, name, color) VALUES (?, ?, ?, ?, ?)');
    show.teams.forEach((t, i) => team.run(showId, t.id, i, t.name, t.color));
    const game = this.db.prepare(
      'INSERT INTO games (id, show_id, position, title, description, type, config_json) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    show.games.forEach((g, i) =>
      game.run(g.id && own.has(g.id) ? g.id : randomUUID(), showId, i, g.title, g.description ?? null, g.type, JSON.stringify(g.config)),
    );
  }

  async get(id: string): Promise<StoredShow | undefined> {
    const show = this.db.prepare('SELECT id, title, updated_at FROM shows WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!show) return undefined;
    const teams = this.db.prepare('SELECT id, name, color FROM teams WHERE show_id = ? ORDER BY position').all(id);
    const games = this.db
      .prepare('SELECT id, title, description, type, config_json FROM games WHERE show_id = ? ORDER BY position')
      .all(id);
    return {
      id: show.id as string,
      title: show.title as string,
      updatedAt: show.updated_at as number,
      teams: teams.map((t) => ({ id: t.id as string, name: t.name as string, color: t.color as string })),
      games: games.map((g) => ({
        id: g.id as string,
        title: g.title as string,
        description: (g.description as string | null) ?? undefined,
        type: g.type as GameType,
        config: JSON.parse(g.config_json as string) as Record<string, unknown>,
      })),
    };
  }

  async list(): Promise<{ id: string; title: string; games: number; updatedAt: number }[]> {
    return this.db
      .prepare(
        `SELECT s.id, s.title, s.updated_at, (SELECT COUNT(*) FROM games g WHERE g.show_id = s.id) AS games
         FROM shows s WHERE s.deleted_at IS NULL ORDER BY s.created_at`,
      )
      .all()
      .map((r) => ({ id: r.id as string, title: r.title as string, games: Number(r.games), updatedAt: r.updated_at as number }));
  }
}
