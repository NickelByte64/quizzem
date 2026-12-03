/** Game types: settings (config) per type and what clients see while playing (views). */

/** How a game with rounds is won. `firstTo`: first team with N round wins. `mostAfterAll`: most round wins after all rounds. */
export type WinRule = { kind: 'firstTo'; rounds: number } | { kind: 'mostAfterAll' };

export type MediaKind = 'image' | 'audio' | 'video';

/** An uploaded file, served at `/media/:id`. */
export interface MediaRef {
  id: string;
  kind: MediaKind;
  /** Original file name, for the editor. */
  name?: string;
}

/** Base of every question. */
export interface QuestionBase {
  prompt: string;
  media?: MediaRef;
}

export interface BuzzerConfig {
  /** Empty: the host asks verbally, rounds are unlimited. */
  questions: (QuestionBase & { answer: string })[];
  winRule: WinRule;
}

export interface ChoiceConfig {
  questions: (QuestionBase & { options: string[]; correct: number })[];
  /** 0 = no limit. */
  timeLimitSec: number;
  winRule: WinRule;
}

export interface EstimateConfig {
  questions: (QuestionBase & { answer: number; unit?: string })[];
  timeLimitSec: number;
  winRule: WinRule;
}

export interface TextConfig {
  /** `answer` is a hint for the host, who judges. */
  questions: (QuestionBase & { answer?: string })[];
  timeLimitSec: number;
  winRule: WinRule;
}

export type TimerMode = 'none' | 'stopwatch' | 'countdown';

export interface PhysicalConfig {
  instructions: string;
  timer: TimerMode;
  /** Countdown length. */
  seconds: number;
  rounds: number;
  winRule: WinRule;
}

export interface GameConfigs {
  buzzer: BuzzerConfig;
  choice: ChoiceConfig;
  estimate: EstimateConfig;
  text: TextConfig;
  physical: PhysicalConfig;
}

export type GameType = keyof GameConfigs;

// ---- Views (sent to clients, per role) ----

/** `ready`: before the question; `asking`: question shown, answers open; `judging`: answers closed, host judges; `revealed`: answer shown. */
export type Phase = 'ready' | 'asking' | 'judging' | 'revealed';

export type BuzzerStatus = 'closed' | 'open' | 'locked';

export interface Buzzer {
  status: BuzzerStatus;
  /** Player who pressed first (decided after a short window). */
  playerId?: string;
  /** How many ms the winner was ahead of the runner-up, if anyone else buzzed. */
  leadMs?: number;
}

export interface RoundsView {
  /** 0-based. */
  round: number;
  /** null = unlimited. */
  rounds: number | null;
  phase: Phase;
  /** Winning team per finished round (null = nobody). */
  results: (string | null)[];
  /** Team that has won the game by its win rule, if any (host then awards it). */
  gameLeaderTeamId?: string;
  winRule: WinRule;
}

export interface QuestionView {
  prompt: string;
  media?: MediaRef;
  /** Host always; everyone else once revealed. Text answers for choice: the option text. */
  answer?: string;
}

export interface AnswerView {
  playerId: string;
  /** choice: option index; estimate: number; text: string. */
  value: string | number;
  correct?: boolean;
  /** estimate: distance to the answer. */
  diff?: number;
}

export interface BuzzerView extends RoundsView {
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
  myAnswer?: string | number;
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

export interface PhysicalView extends RoundsView {
  type: 'physical';
  instructions: string;
  timer: { mode: TimerMode; seconds: number; running: boolean; startedAt?: number; elapsedMs: number };
}

export type GameView = BuzzerView | ChoiceView | EstimateView | TextView | PhysicalView;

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
  // player
  /** `pressedAt` = press time on the server clock (clock sync). */
  buzz: { pressedAt?: number };
  answer: { value: string | number; pressedAt?: number };
}

export type GameCommand = { [K in keyof GameCommands]: { command: K; data: GameCommands[K] } }[keyof GameCommands];
