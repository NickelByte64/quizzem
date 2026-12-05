import type { FinalTeam, GameConfigs, GameType, JokerSetting, Phase, Playback, Player, Team } from '@quizzem/shared';

/** Bump when MatchState changes shape, and migrate in `migrateState` if possible (else open matches are ended on start). */
export const STATE_VERSION = 4;

/** Round progress every game type shares. `results` holds one entry per finished round, in order. */
export interface RoundsPlay {
  round: number;
  phase: Phase;
  /** Winning team per finished round; null = nobody. */
  results: (string | null)[];
  /**
   * Points per team for a finished round, when it is not simply 1 for the winner (same index as `results`).
   * Missing or null: the winner gets 1. Old saved matches have none.
   */
  points?: (Record<string, number> | null)[];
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
  /** Ended by the host; read-only from then on. */
  ended?: boolean;
  /** The show's joker rule (missing = no jokers). Since version 4. */
  joker?: { kind: Exclude<JokerSetting['kind'], 'off'>; untilGame: number };
  /** teamId → id of the game it played its joker on. */
  jokers?: Record<string, string>;
  /** Teams whose phones asked for their joker on the current game. */
  jokerRequests?: string[];
  /** playerId → secret of that player's phone (never sent to anyone else). Players of older saves have none yet. */
  playerSecrets?: Record<string, string>;
  /**
   * Players whose phone has sent its secret back at least once (so its page stores it). Only for them is the secret
   * required: a phone still running an older page never sends one and would otherwise lose its seat on reload.
   */
  confirmedPlayers?: string[];
}

/**
 * A saved state in the current shape, or undefined if it is too old to continue.
 * 3 → 4: jokers were added; all new fields are optional, so only the version changes.
 */
export function migrateState(state: { version?: number }): MatchState | undefined {
  if (state.version === STATE_VERSION) return state as MatchState;
  if (state.version === 3) return { ...(state as Omit<MatchState, 'version'>), version: STATE_VERSION };
  return undefined;
}

/** Final scores and the winner (none on a tie). Tolerates states of older versions. */
export function summarize(state: Pick<MatchState, 'title' | 'teams'>): { title: string; teams: FinalTeam[]; winnerTeamId?: string } {
  const teams = (state.teams ?? []).map(({ id, name, color, score }) => ({ id, name, color, score }));
  const [top, second] = [...teams].sort((a, b) => b.score - a.score);
  const winnerTeamId = top && (!second || top.score > second.score) ? top.id : undefined;
  return { title: state.title ?? '', teams, ...(winnerTeamId ? { winnerTeamId } : {}) };
}
