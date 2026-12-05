import type {
  BuzzerQuestion,
  ChoiceQuestion,
  EstimateQuestion,
  Item,
  MapQuestion,
  MatchQuestion,
  MemorizeWhere,
  OrderQuestion,
  Point,
  RevealKind,
  TextQuestion,
} from './questions.js';
import type { Category } from './categories.js';
import type { MediaRef } from './core.js';
import type { TaskInput, TimerMode } from './tasks.js';

/** Game types: settings (config) per type and what clients see while playing (views). */

/** How a game with rounds is won. `firstTo`: first team with N round wins. `mostAfterAll`: most round wins after all rounds. */
export type WinRule = { kind: 'firstTo'; rounds: number } | { kind: 'mostAfterAll' };

/** Base of every question. */
export type QuestionBase = Pick<BuzzerQuestion, 'id' | 'prompt' | 'media' | 'memorize'>;

/** What a wrong buzzer answer does. `lockout`: the team can't buzz again this round. `steal`: the other team(s) get the point ("Blamieren oder Kassieren"). */
export type WrongRule = 'lockout' | 'steal';

/** Answer rules every buzzer game shares (buzzer quiz, category board). */
export interface BuzzerRules {
  /** Seconds to answer after buzzing; 0 = no limit. Running out counts as a wrong answer. */
  answerSec: number;
  wrong: WrongRule;
}

export interface BuzzerConfig extends BuzzerRules {
  /** Empty: the host asks verbally, rounds are unlimited. */
  questions: BuzzerQuestion[];
  /** Questions with a gradual reveal: a correct answer is worth up to this many points, fewer the more was shown. 0 = off (1 per round). */
  earlyPoints: number;
  winRule: WinRule;
}

export interface ChoiceConfig {
  questions: ChoiceQuestion[];
  /** 0 = no limit. */
  timeLimitSec: number;
  winRule: WinRule;
}

export interface EstimateConfig {
  questions: EstimateQuestion[];
  timeLimitSec: number;
  winRule: WinRule;
}

export interface TextConfig {
  /** `answer` is a hint for the host, who judges. */
  questions: TextQuestion[];
  timeLimitSec: number;
  winRule: WinRule;
}

export interface MapConfig {
  questions: MapQuestion[];
  timeLimitSec: number;
  winRule: WinRule;
}

export interface OrderConfig {
  questions: OrderQuestion[];
  timeLimitSec: number;
  /** Every team scores a point per item in the right place (else the best team wins the round). */
  partial: boolean;
  winRule: WinRule;
}

export interface MatchConfig {
  questions: MatchQuestion[];
  timeLimitSec: number;
  /** Every team scores a point per correct pair (else the best team wins the round). */
  partial: boolean;
  winRule: WinRule;
}

export interface PhysicalConfig {
  /** From the task library; `id` missing = new task. */
  task: TaskInput;
  rounds: number;
  winRule: WinRule;
}

/**
 * Category board: one column per category, one cell per level (harder = more points).
 * A cell's question is the board question with that category and level. Played as a buzzer round.
 */
export interface BoardConfig extends BuzzerRules {
  /** Columns, left to right (a copy, so names stay as they were when the match started). */
  categories: Category[];
  /** Points per level; index 0 = level 1. */
  points: number[];
  questions: BuzzerQuestion[];
}

export interface GameConfigs {
  buzzer: BuzzerConfig;
  choice: ChoiceConfig;
  estimate: EstimateConfig;
  text: TextConfig;
  map: MapConfig;
  order: OrderConfig;
  match: MatchConfig;
  physical: PhysicalConfig;
  board: BoardConfig;
}

export type GameType = keyof GameConfigs;

// ---- Views (sent to clients, per role) ----

/** `ready`: before the question; `memorizing`: memory content shown before the question (see `Memorize`); `asking`: question shown, answers open; `judging`: answers closed, host judges; `revealed`: answer shown. */
export type Phase = 'ready' | 'memorizing' | 'asking' | 'judging' | 'revealed';

export type BuzzerStatus = 'closed' | 'open' | 'locked';

export interface Buzzer {
  status: BuzzerStatus;
  /** Player who pressed first (decided after a short window). */
  playerId?: string;
  /** How many ms the winner was ahead of the runner-up, if anyone else buzzed. */
  leadMs?: number;
  /** Server time when the buzzing player's answer time runs out (answer timer on). */
  deadline?: number;
}

export interface RoundsView {
  /** 0-based. */
  round: number;
  /** null = unlimited. */
  rounds: number | null;
  phase: Phase;
  /** Winning team per finished round (null = nobody, or several teams scored: see `points`). */
  results: (string | null)[];
  /** Points per team id in this game: 1 per round won, unless a round gave points to several teams (steal with 3+ teams). */
  points: Record<string, number>;
  /** Team that has won the game by its win rule, if any (host then awards it). */
  gameLeaderTeamId?: string;
  winRule: WinRule;
}

/** A gradual reveal in progress (see `Reveal`). */
export interface RevealView {
  kind: RevealKind;
  seconds: number;
  steps: number[];
  /** Picture reveals: time shown so far while paused; plus `now - startedAt` while running. */
  elapsedMs: number;
  /** Set while the reveal runs (server clock). */
  startedAt?: number;
  /** Snippets played so far. */
  snippet: number;
  /** Everything is shown (answered, revealed or "show all"). */
  done: boolean;
  /** Max points for a correct answer (0 = off). */
  earlyPoints: number;
}

/** The memory stage of a question. The content is sent only to whoever should see it right now. */
export interface MemorizeView {
  where: MemorizeWhere;
  seconds: number;
  /** While memorizing: when the content disappears (server clock). */
  endsAt?: number;
  /** Host always; screen/phones (by `where`) while memorizing; everyone after the reveal. */
  text?: string;
  media?: MediaRef;
}

export interface QuestionView {
  /** Empty for screen and phones while memorizing (the question comes after). */
  prompt: string;
  memorize?: MemorizeView;
  media?: MediaRef;
  reveal?: RevealView;
  /** Host always; everyone else once revealed. Text answers for choice: the option text. */
  answer?: string;
}

/** A player's answer: an option index or number, a text, or a list of numbers (map: [x, y]). */
export type AnswerValue = string | number | number[];

export interface AnswerView {
  playerId: string;
  /** choice: option index; estimate: number; text: string; map: [x, y]; order: item indices as shown, in the chosen order; match: per left item, the shown right item. */
  value: AnswerValue;
  correct?: boolean;
  /** estimate: distance to the answer; map: distance in % of the map width; order: items in the wrong place. */
  diff?: number;
  /** order: items in the right place; match: correct pairs. */
  score?: number;
}

export interface BuzzerView extends RoundsView, BuzzerRules {
  type: 'buzzer';
  /** Hidden from non-hosts until the round starts. */
  question?: QuestionView;
  buzzer: Buzzer;
  /** Teams that answered wrong this round and can't buzz again. */
  lockedTeams: string[];
}

export interface AnswersViewBase extends RoundsView {
  question?: QuestionView;
  /** Server time when answers close (timed questions). */
  deadline?: number;
  answeredCount: number;
  /** The viewing player's own answer. */
  myAnswer?: AnswerValue;
  /** Host: always. Others: after reveal. */
  answers?: AnswerView[];
}

export interface ChoiceView extends AnswersViewBase {
  type: 'choice';
  options?: string[];
  /** Index of the correct option (host, or after reveal). */
  correct?: number;
}

export interface EstimateView extends AnswersViewBase {
  type: 'estimate';
  unit?: string;
}

export interface TextView extends AnswersViewBase {
  type: 'text';
}

export interface MapView extends AnswersViewBase {
  type: 'map';
  /** The map image (the question's media, not shown as question media). */
  map?: MediaRef;
  /** Width / height of the map image. */
  aspect: number;
  /** The right spot (host, or after reveal). */
  target?: Point;
  /** Shown with the right spot. */
  label?: string;
}

export interface PhysicalView extends RoundsView {
  type: 'physical';
  instructions: string;
  timer: { mode: TimerMode; seconds: number; running: boolean; startedAt?: number; elapsedMs: number };
}

export interface BoardCell {
  level: number;
  points: number;
  /** No question for this cell. */
  empty: boolean;
  played: boolean;
  /** Who got the points of a played cell (null = nobody). */
  teamId?: string | null;
}

/** Rounds = filled cells, in the order the host picks them. */
export interface BoardView extends RoundsView, BuzzerRules {
  type: 'board';
  categories: Pick<Category, 'name' | 'color' | 'emoji'>[];
  /** `cells[category][level - 1]` */
  cells: BoardCell[][];
  /** The cell being played this round. */
  pick?: { category: number; level: number };
  /** Board points per team id (the game's winner gets the game's match points). */
  boardPoints: Record<string, number>;
  question?: QuestionView;
  buzzer: Buzzer;
  lockedTeams: string[];
}

/** Order game: players see the items shuffled (the same for everyone) and put them in order. */
export interface OrderView extends AnswersViewBase {
  type: 'order';
  /** Shuffled; answers refer to these positions. */
  items?: Item[];
  /** The right order as positions in `items` (host, or after reveal). */
  solution?: number[];
  /** Per shown item, e.g. its year (host, or after reveal). */
  values?: (string | undefined)[];
  partial: boolean;
}

/** Matching game: the left items in order, the right items shuffled (the same for everyone). */
export interface MatchView extends AnswersViewBase {
  type: 'match';
  left?: Item[];
  /** Shuffled; answers refer to these positions. */
  right?: Item[];
  /** Per left item, the position of its partner in `right` (host, or after reveal). */
  solution?: number[];
  partial: boolean;
}

export type GameView = BuzzerView | ChoiceView | EstimateView | TextView | MapView | OrderView | MatchView | PhysicalView | BoardView;

// ---- Commands for the current game ----

type Empty = Record<string, never>;

export interface GameCommands {
  // host
  /** Show the question / start the round. */
  start: Empty;
  /** Stop accepting answers (free text → judging). */
  close: Empty;
  /** Buzzer: judge the buzzing player. Free text: judge `playerId`'s answer. */
  judge: { correct: boolean; playerId?: string };
  reveal: Empty;
  next: Empty;
  /** Override who won the current round. */
  setResult: { teamId: string | null };
  openBuzzer: Empty;
  closeBuzzer: Empty;
  timerStart: Empty;
  timerStop: Empty;
  timerReset: Empty;
  /** Gradual reveal: show the whole picture now. */
  revealAll: Empty;
  /** Snippets reveal: play the next, longer part of the audio. */
  nextSnippet: Empty;
  /** Memory stage: hide the content now and ask the question. */
  skipMemorize: Empty;
  /** Memory stage: show the content again (before anyone has answered or buzzed). */
  showMemorize: Empty;
  /** Board: play this cell (moves on from a finished round). */
  pick: { category: number; level: number };
  // player
  /** `pressedAt` = press time on the server clock (clock sync). */
  buzz: { pressedAt?: number };
  answer: { value: AnswerValue; pressedAt?: number };
}

export type GameCommand = { [K in keyof GameCommands]: { command: K; data: GameCommands[K] } }[keyof GameCommands];
