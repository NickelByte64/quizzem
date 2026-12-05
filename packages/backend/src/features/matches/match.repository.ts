import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { Inject, Injectable } from '@nestjs/common';
import type { FinalTeam } from '@quizzem/shared';
import { SQLITE } from '../../core/db/sqlite.js';
import { type MatchState, summarize } from '../games/match-state.js';

type Row = Record<string, unknown>;

/** One played game night of a show. */
export interface Match {
  id: string;
  showId: string;
  state: MatchState;
  startedAt: number;
  updatedAt: number;
  endedAt?: number;
}

/** Final result of a match, stored when it ends. */
export interface MatchSummary {
  title: string;
  teams: FinalTeam[];
  winnerTeamId?: string;
}

export type EndedMatch = Match & { endedAt: number; summary: MatchSummary };

/** Storage interface; abstract class so it doubles as the Nest DI token. Async so a Postgres version fits. */
export abstract class MatchRepository {
  abstract create(showId: string, state: MatchState): Promise<Match>;
  /** Most recently updated match that has not ended. */
  abstract findOpen(): Promise<Match | undefined>;
  abstract saveState(id: string, state: MatchState): Promise<void>;
  /** `summary` defaults to one computed from the saved state. */
  abstract end(id: string, summary?: MatchSummary): Promise<void>;
  /** Newest first. Without the full state. */
  abstract listEnded(): Promise<Omit<EndedMatch, 'state'>[]>;
  abstract getEnded(id: string): Promise<EndedMatch | undefined>;
  /** Only ended matches can be deleted. */
  abstract delete(id: string): Promise<boolean>;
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
