import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { Inject, Injectable } from '@nestjs/common';
import type { GameType } from '@quizzem/shared';
import { type MatchState, summarize } from '../games/match-state.js';
import { type EndedMatch, type Match, MatchRepository, type MatchSummary, type Media, MediaRepository, type NewShow, type ShowDefinition, ShowRepository } from './repositories.js';
import { SQLITE } from './sqlite.js';
import { transaction } from './transaction.js';

type Row = Record<string, unknown>;

@Injectable()
export class SqliteShowRepository extends ShowRepository {
  constructor(@Inject(SQLITE) private readonly db: DatabaseSync) {
    super();
  }

  async create(show: NewShow): Promise<ShowDefinition> {
    const id = randomUUID();
    const now = Date.now();
    transaction(this.db, () => {
      this.db.prepare('INSERT INTO shows (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)').run(id, show.title, now, now);
      this.insertParts(id, show, new Set());
    });
    return (await this.get(id))!;
  }

  async update(id: string, show: NewShow): Promise<ShowDefinition | undefined> {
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
      game.run(
        g.id && own.has(g.id) ? g.id : randomUUID(),
        showId,
        i,
        g.title,
        g.description ?? null,
        g.type ?? 'buzzer',
        JSON.stringify(g.config ?? {}),
      ),
    );
  }

  async get(id: string): Promise<ShowDefinition | undefined> {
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
        config: JSON.parse(g.config_json as string) as unknown,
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

@Injectable()
export class SqliteMatchRepository extends MatchRepository {
  constructor(@Inject(SQLITE) private readonly db: DatabaseSync) {
    super();
  }

  async create(showId: string, state: MatchState): Promise<Match> {
    const now = Date.now();
    const match: Match = { id: randomUUID(), showId, state, startedAt: now, updatedAt: now };
    this.db
      .prepare('INSERT INTO matches (id, show_id, state_json, started_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(match.id, showId, JSON.stringify(state), now, now);
    return match;
  }

  async findOpen(): Promise<Match | undefined> {
    const row = this.db
      .prepare('SELECT * FROM matches WHERE ended_at IS NULL ORDER BY updated_at DESC LIMIT 1')
      .get();
    return row && toMatch(row);
  }

  async saveState(id: string, state: MatchState): Promise<void> {
    this.db
      .prepare('UPDATE matches SET state_json = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(state), Date.now(), id);
  }

  async end(id: string, summary?: MatchSummary): Promise<void> {
    const row = this.db.prepare('SELECT state_json FROM matches WHERE id = ? AND ended_at IS NULL').get(id);
    if (!row) return;
    summary ??= summarize(JSON.parse(row.state_json as string) as MatchState);
    this.db
      .prepare('UPDATE matches SET ended_at = ?, winner_team_id = ?, summary_json = ? WHERE id = ?')
      .run(Date.now(), summary.winnerTeamId ?? null, JSON.stringify(summary), id);
  }

  async listEnded(): Promise<Omit<EndedMatch, 'state'>[]> {
    return this.db
      .prepare(
        `SELECT id, show_id, started_at, updated_at, ended_at, summary_json,
           CASE WHEN summary_json IS NULL THEN state_json END AS state_json
         FROM matches WHERE ended_at IS NOT NULL ORDER BY ended_at DESC`,
      )
      .all()
      .map((row) => {
        const { state: _state, ...match } = toEnded(row);
        return match;
      });
  }

  async getEnded(id: string): Promise<EndedMatch | undefined> {
    const row = this.db.prepare('SELECT * FROM matches WHERE id = ? AND ended_at IS NOT NULL').get(id);
    return row && toEnded(row);
  }

  async delete(id: string): Promise<boolean> {
    return this.db.prepare('DELETE FROM matches WHERE id = ? AND ended_at IS NOT NULL').run(id).changes > 0;
  }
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

/** Matches ended before summaries existed (step 06) get one from their state. */
function toEnded(row: Row): EndedMatch {
  const state = row.state_json ? (JSON.parse(row.state_json as string) as MatchState) : undefined;
  const summary = row.summary_json ? (JSON.parse(row.summary_json as string) as MatchSummary) : summarize(state!);
  return {
    id: row.id as string,
    showId: row.show_id as string,
    state: state!,
    startedAt: row.started_at as number,
    updatedAt: row.updated_at as number,
    endedAt: row.ended_at as number,
    summary,
  };
}

function toMatch(row: Row): Match {
  return {
    id: row.id as string,
    showId: row.show_id as string,
    state: JSON.parse(row.state_json as string) as MatchState,
    startedAt: row.started_at as number,
    updatedAt: row.updated_at as number,
    endedAt: (row.ended_at as number | null) ?? undefined,
  };
}
