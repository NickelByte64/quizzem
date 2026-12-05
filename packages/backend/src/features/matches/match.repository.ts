import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import type { FinalTeam } from '@quizzem/shared';
import { KNEX } from '../../core/db/knex.js';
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

/** Storage interface; abstract class so it doubles as the Nest DI token. */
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

/** SQLite or Postgres via Knex. */
@Injectable()
export class KnexMatchRepository extends MatchRepository {
  constructor(@Inject(KNEX) private readonly db: Knex) {
    super();
  }

  async create(showId: string, state: MatchState): Promise<Match> {
    const now = Date.now();
    const match: Match = { id: randomUUID(), showId, state, startedAt: now, updatedAt: now };
    await this.db('matches').insert({ id: match.id, show_id: showId, state_json: JSON.stringify(state), started_at: now, updated_at: now });
    return match;
  }

  async findOpen(): Promise<Match | undefined> {
    const row = await this.db('matches').whereNull('ended_at').orderBy('updated_at', 'desc').first<Row | undefined>();
    return row && toMatch(row);
  }

  async saveState(id: string, state: MatchState): Promise<void> {
    await this.db('matches')
      .where({ id })
      .update({ state_json: JSON.stringify(state), updated_at: Date.now() });
  }

  async end(id: string, summary?: MatchSummary): Promise<void> {
    const row = await this.db('matches').select('state_json').where({ id }).whereNull('ended_at').first<Row | undefined>();
    if (!row) return;
    summary ??= summarize(JSON.parse(row.state_json as string) as MatchState);
    await this.db('matches')
      .where({ id })
      .update({ ended_at: Date.now(), winner_team_id: summary.winnerTeamId ?? null, summary_json: JSON.stringify(summary) });
  }

  async listEnded(): Promise<Omit<EndedMatch, 'state'>[]> {
    const rows: Row[] = await this.db('matches')
      .select('id', 'show_id', 'started_at', 'updated_at', 'ended_at', 'summary_json')
      // Matches ended before summaries existed (step 06) need their state to compute one.
      .select(this.db.raw('CASE WHEN summary_json IS NULL THEN state_json END AS state_json'))
      .whereNotNull('ended_at')
      .orderBy('ended_at', 'desc');
    return rows.map((row) => {
      const { state: _state, ...match } = toEnded(row);
      return match;
    });
  }

  async getEnded(id: string): Promise<EndedMatch | undefined> {
    const row = await this.db('matches').where({ id }).whereNotNull('ended_at').first<Row | undefined>();
    return row && toEnded(row);
  }

  async delete(id: string): Promise<boolean> {
    return (await this.db('matches').where({ id }).whereNotNull('ended_at').delete()) > 0;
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
    startedAt: Number(row.started_at),
    updatedAt: Number(row.updated_at),
    endedAt: Number(row.ended_at),
    summary,
  };
}

function toMatch(row: Row): Match {
  return {
    id: row.id as string,
    showId: row.show_id as string,
    state: JSON.parse(row.state_json as string) as MatchState,
    startedAt: Number(row.started_at),
    updatedAt: Number(row.updated_at),
    endedAt: row.ended_at === null || row.ended_at === undefined ? undefined : Number(row.ended_at),
  };
}
