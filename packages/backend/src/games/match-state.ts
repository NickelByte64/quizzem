import type { GameConfigs, GameType, Phase, Playback, Player, Team } from '@quizzem/shared';

/** Bump when MatchState changes shape. Open matches of an older version are ended on start. */
export const STATE_VERSION = 2;

/** Round progress every game type shares. `results` holds one entry per finished round, in order. */
export interface RoundsPlay {
  round: number;
  phase: Phase;
  /** Winning team per finished round; null = nobody. */
  results: (string | null)[];
}

export interface MatchGame<T extends GameType = GameType> {
  id: string;
  title: string;
  description?: string;
  type: T;
  points: number;
  winnerTeamId?: string;
  tiebreak?: boolean;
  config: GameConfigs[T];
  /** Type-specific progress, see each game module. */
  play: RoundsPlay;
}

/** The full server-side state of a match, including answers. Saved as `matches.state_json`. Clients get `ShowState`. */
export interface MatchState {
  version: typeof STATE_VERSION;
  title: string;
  teams: Team[];
  players: Player[];
  games: MatchGame[];
  currentGameIndex: number;
  /** Media playback on the screen; reset when the round or game changes. */
  playback?: Playback;
}
