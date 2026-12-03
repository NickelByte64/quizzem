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

export interface Game {
  id: string;
  title: string;
  description?: string;
  /** Schlag den Raab: game n is worth n points. */
  points: number;
  winnerTeamId?: string;
}

export type BuzzerStatus = 'closed' | 'open' | 'locked';

export interface Buzzer {
  status: BuzzerStatus;
  /** Player who pressed first (decided after a short window, see ShowService.buzz). */
  playerId?: string;
  /** How many ms the winner was ahead of the runner-up, if anyone else buzzed. */
  leadMs?: number;
}

export interface ShowState {
  title: string;
  teams: Team[];
  players: Player[];
  games: Game[];
  currentGameIndex: number;
  buzzer: Buzzer;
}

/** Who the receiving connection is. */
export interface Me {
  role: Role;
  /** Set for a player who has joined. */
  playerId?: string;
}
