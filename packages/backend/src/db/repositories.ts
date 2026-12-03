import type { FinalTeam, GameType } from '@quizzem/shared';
import type { MatchState } from '../games/match-state.js';

/**
 * Storage interfaces. Abstract classes so they double as Nest DI tokens.
 * Async on purpose: SQLite is sync, but a Postgres version would not be.
 */

export interface NewShow {
  title: string;
  /** Team ids are chosen by the show author (e.g. "red") and unique per show. */
  teams: { id: string; name: string; color: string }[];
  /** `type` defaults to buzzer; `config` is checked by the game type. */
  /** `id` keeps a game's id on update (if it belongs to the show). */
  games: { id?: string; title: string; description?: string; type?: GameType; config?: unknown }[];
}

export interface ShowDefinition {
  id: string;
  title: string;
  updatedAt?: number;
  teams: { id: string; name: string; color: string }[];
  games: { id: string; title: string; description?: string; type: GameType; config: unknown }[];
}

export abstract class ShowRepository {
  abstract create(show: NewShow): Promise<ShowDefinition>;
  abstract get(id: string): Promise<ShowDefinition | undefined>;
  /** Oldest first; without deleted shows. */
  abstract list(): Promise<{ id: string; title: string; games: number; updatedAt: number }[]>;
  /** Replaces title, teams and games. undefined if the show doesn't exist. */
  abstract update(id: string, show: NewShow): Promise<ShowDefinition | undefined>;
  /** Hides the show; matches played with it stay in history. */
  abstract delete(id: string): Promise<boolean>;
}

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

export abstract class MediaRepository {
  abstract create(media: Omit<Media, 'id'>): Promise<Media>;
  abstract get(id: string): Promise<Media | undefined>;
  abstract setShow(ids: string[], showId: string): Promise<void>;
}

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
