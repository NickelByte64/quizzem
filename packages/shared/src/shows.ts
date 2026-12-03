import type { GameConfigs, GameType } from './games.js';

/** Shows as the library and editor see them (REST `/api/shows`). */

export interface ShowTeam {
  /** Unique per show, e.g. "red". Players keep their team across matches by this id. */
  id: string;
  name: string;
  color: string;
}

/** One game of a show; `config` depends on the type. `id` is missing for games not saved yet. */
export type GameDef = {
  [T in GameType]: { id?: string; title: string; description?: string; type: T; config: GameConfigs[T] };
}[GameType];

/** What the editor saves (`PUT /api/shows/:id`). */
export interface ShowInput {
  title: string;
  teams: ShowTeam[];
  games: GameDef[];
}

export interface ShowDoc extends ShowInput {
  id: string;
  updatedAt: number;
}

export interface ShowListItem {
  id: string;
  title: string;
  games: number;
  updatedAt: number;
  /** The running match plays this show: can't be deleted. */
  inUse: boolean;
}
