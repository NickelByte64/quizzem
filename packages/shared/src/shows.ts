import { z } from 'zod';
import { clampedInt, optionalText, text } from './core.js';
import type { QuestionType } from './questions.js';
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

/**
 * Joker per team, once per match: `double` = twice the points if the team wins that game;
 * `standIn` = someone else plays that game for the team (the host arranges it, the app shows it).
 */
export const JOKER_KINDS = ['off', 'double', 'standIn'] as const;
export type JokerKind = (typeof JOKER_KINDS)[number];

export interface JokerSetting {
  kind: JokerKind;
  /** The last game (1-based) a joker may be played on. */
  untilGame: number;
}

export const DEFAULT_JOKER: JokerSetting = { kind: 'off', untilGame: 6 };

/** What the editor saves (`PUT /api/shows/:id`). */
export interface ShowInput {
  title: string;
  teams: ShowTeam[];
  games: GameDef[];
  joker: JokerSetting;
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

export const GAME_TYPES = ['buzzer', 'choice', 'estimate', 'text', 'map', 'order', 'match', 'physical', 'board'] as const satisfies readonly GameType[];

/** Which bank questions a game type plays (none: physical). */
export const GAME_QUESTION_TYPE: Record<GameType, QuestionType | undefined> = {
  buzzer: 'buzzer',
  choice: 'choice',
  estimate: 'estimate',
  text: 'text',
  map: 'map',
  order: 'order',
  match: 'match',
  physical: undefined,
  board: 'buzzer',
};
export const MAX_TEAMS = 8;
export const MAX_GAMES = 50;
export const TEAM_COLORS = ['#dc2626', '#2563eb', '#16a34a', '#ca8a04', '#9333ea', '#ea580c', '#0891b2', '#db2777'];
const COLOR = /^#[0-9a-f]{6}$/i;

const required = (max: number, message: string) => text(max).pipe(z.string().min(1, message));
/** Missing or not a list → empty list (then "add at least one …"). */
const list = <T extends z.ZodType>(item: T) => z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(item));

/**
 * The show itself: title, teams, games. Each game's `config` is checked by its game type on the server.
 * Team ids are only the editor's business: missing or repeated ones are made unique instead of failing.
 */
export const showInputSchema = z.object({
  title: required(100, 'The show needs a title.'),
  teams: list(z.object({ id: optionalText(40), name: required(40, 'needs a name.'), color: z.unknown().optional() }))
    .pipe(z.array(z.any()).min(1, 'Add at least one team.').max(MAX_TEAMS, `At most ${MAX_TEAMS} teams.`))
    .transform((teams): ShowTeam[] => {
      const ids = new Set<string>();
      return teams.map((t: { id?: string; name: string; color: unknown }, i) => {
        let id = t.id;
        if (!id || ids.has(id)) for (let n = i + 1; !id || ids.has(id); n++) id = `team-${n}`;
        ids.add(id);
        const color = typeof t.color === 'string' && COLOR.test(t.color) ? t.color : TEAM_COLORS[i % TEAM_COLORS.length];
        return { id, name: t.name, color };
      });
    }),
  games: list(
    z.object({
      id: optionalText(64),
      title: required(100, 'needs a title.'),
      description: optionalText(1000),
      type: z.enum(GAME_TYPES, { error: 'unknown game type.' }).default('buzzer'),
      config: z.unknown().optional(),
    }),
  ).pipe(z.array(z.any()).min(1, 'Add at least one game.').max(MAX_GAMES, `At most ${MAX_GAMES} games.`)),
  joker: z
    .object({ kind: z.enum(JOKER_KINDS).catch('off'), untilGame: clampedInt(DEFAULT_JOKER.untilGame, 1, MAX_GAMES) })
    .catch(DEFAULT_JOKER),
});

/** A checked show whose game configs are not checked yet. */
export interface ShowEnvelope {
  title: string;
  teams: ShowTeam[];
  joker: JokerSetting;
  games: { id?: string; title: string; description?: string; type: GameType; config: unknown }[];
}
