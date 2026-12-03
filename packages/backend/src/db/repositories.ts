import type { ShowState } from '@quizzem/shared';

/**
 * Storage interfaces. Abstract classes so they double as Nest DI tokens.
 * Async on purpose: SQLite is sync, but a Postgres version would not be.
 */

export interface NewShow {
  title: string;
  /** Team ids are chosen by the show author (e.g. "red") and unique per show. */
  teams: { id: string; name: string; color: string }[];
  games: { title: string; description?: string }[];
}

export interface ShowDefinition {
  id: string;
  title: string;
  teams: { id: string; name: string; color: string }[];
  games: { id: string; title: string; description?: string; type: string }[];
}

export abstract class ShowRepository {
  abstract create(show: NewShow): Promise<ShowDefinition>;
  abstract get(id: string): Promise<ShowDefinition | undefined>;
  abstract list(): Promise<{ id: string; title: string }[]>;
}

/** One played game night of a show. */
export interface Match {
  id: string;
  showId: string;
  state: ShowState;
  startedAt: number;
  updatedAt: number;
  endedAt?: number;
}

export abstract class MatchRepository {
  abstract create(showId: string, state: ShowState): Promise<Match>;
  /** Most recently updated match that has not ended. */
  abstract findOpen(): Promise<Match | undefined>;
  abstract saveState(id: string, state: ShowState): Promise<void>;
  abstract end(id: string): Promise<void>;
}
