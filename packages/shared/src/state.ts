import type { GameType, GameView } from './games.js';
import type { JokerKind } from './shows.js';

export type Role = 'host' | 'screen' | 'player';

export interface Team {
  id: string;
  name: string;
  color: string;
  score: number;
}

export interface Player {
  id: string;
  name: string;
  teamId: string;
  connected: boolean;
}

export interface GameSummary {
  id: string;
  title: string;
  description?: string;
  type: GameType;
  /** Schlag den Raab: game n is worth n points. */
  points: number;
  winnerTeamId?: string;
  /** Extra game added to break a tie at the end. */
  tiebreak?: boolean;
  /** Teams that played their joker on this game. */
  jokerTeamIds?: string[];
}

/** The match's joker rule and who has used theirs (see `JokerSetting`). */
export interface JokerState {
  kind: Exclude<JokerKind, 'off'>;
  untilGame: number;
  /** teamId → id of the game it played its joker on. */
  used: Record<string, string>;
  /** Teams whose phones asked to play the joker on the current game (the host confirms). */
  requests: string[];
  /** A joker can be played on the current game right now (before it starts, before the cutoff and match point). */
  open: boolean;
}

/** Schlag-den-Raab standings. */
export interface MatchStatus {
  /** Points of games nobody has won yet. */
  remainingPoints: number;
  /** Team with the most points, if exactly one. */
  leaderTeamId?: string;
  /** No other team can catch up with the leader anymore. */
  decided: boolean;
  /** Every game has a winner. */
  finished: boolean;
  /** Finished with several teams on top: a tiebreak game is needed. */
  tie: boolean;
  /** "Matchball": teams that decide the match by winning the current game. */
  matchPointTeamIds: string[];
}

/** Audio/video of the current question on the screen, controlled by the host. */
export interface Playback {
  playing: boolean;
  /** Bumped on "restart": the screen jumps back to the start. */
  rev: number;
  /** Stop after this many seconds (snippets reveal). */
  stopAt?: number;
}

/** What a client sees: a per-role view of the match (no answers before they are revealed). */
export interface ShowState {
  title: string;
  teams: Team[];
  players: Player[];
  games: GameSummary[];
  currentGameIndex: number;
  current: GameView;
  match: MatchStatus;
  playback: Playback;
  /** The host ended the match: final scores, nothing can change anymore. */
  ended: boolean;
  /** Missing: no jokers in this show. */
  joker?: JokerState;
  /** Host only: the last save of the match failed (e.g. disk full); cleared by the next successful one. */
  saveProblem?: string;
  /** Screen only: pictures of this game and the next one, so they are in its cache before they are shown. */
  preload?: string[];
}

/** Who the receiving connection is. */
export interface Me {
  role: Role;
  /** Set for a player who has joined. Public: everyone sees all player ids. */
  playerId?: string;
  /** Only ever sent to this player's own connections: proves on reconnect that it is really them (the id is public). */
  secret?: string;
}
