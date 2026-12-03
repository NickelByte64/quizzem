import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { Inject, Injectable } from '@nestjs/common';
import type { GameType } from '@quizzem/shared';
import type { MatchState } from '../games/match-state.js';
import { type Match, MatchRepository, type NewShow, type ShowDefinition, ShowRepository } from './repositories.js';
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
      const team = this.db.prepare('INSERT INTO teams (show_id, id, position, name, color) VALUES (?, ?, ?, ?, ?)');
      show.teams.forEach((t, i) => team.run(id, t.id, i, t.name, t.color));
      const game = this.db.prepare(
        'INSERT INTO games (id, show_id, position, title, description, type, config_json) VALUES (?, ?, ?, ?, ?, ?, ?)',
      );
      show.games.forEach((g, i) =>
        game.run(randomUUID(), id, i, g.title, g.description ?? null, g.type ?? 'buzzer', JSON.stringify(g.config ?? {})),
      );
    });
    return (await this.get(id))!;
  }

  async get(id: string): Promise<ShowDefinition | undefined> {
    const show = this.db.prepare('SELECT id, title FROM shows WHERE id = ?').get(id);
    if (!show) return undefined;
    const teams = this.db.prepare('SELECT id, name, color FROM teams WHERE show_id = ? ORDER BY position').all(id);
    const games = this.db
      .prepare('SELECT id, title, description, type, config_json FROM games WHERE show_id = ? ORDER BY position')
      .all(id);
    return {
      id: show.id as string,
      title: show.title as string,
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

  async list(): Promise<{ id: string; title: string }[]> {
    return this.db
      .prepare('SELECT id, title FROM shows ORDER BY created_at')
      .all()
      .map((r) => ({ id: r.id as string, title: r.title as string }));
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

  async end(id: string): Promise<void> {
    this.db.prepare('UPDATE matches SET ended_at = ? WHERE id = ? AND ended_at IS NULL').run(Date.now(), id);
  }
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
