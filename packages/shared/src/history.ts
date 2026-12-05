import type { GameType } from './games.js';

/** Past matches (REST `/api/matches`). */

export interface FinalTeam {
  id: string;
  name: string;
  color: string;
  score: number;
}

export interface MatchListItem {
  id: string;
  showId: string;
  title: string;
  startedAt: number;
  endedAt: number;
  teams: FinalTeam[];
  /** Missing on a tie. */
  winnerTeamId?: string;
}

export interface MatchDetail extends MatchListItem {
  games: { title: string; type: GameType; points: number; winnerTeamId?: string; tiebreak?: boolean; jokerTeamIds?: string[] }[];
  /** The match's joker rule, if it had one. */
  joker?: 'double' | 'standIn';
  players: { name: string; teamId: string }[];
}
