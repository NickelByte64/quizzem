import {
  type BeforeApplicationShutdown,
  Injectable,
  Logger,
  type OnModuleInit,
} from '@nestjs/common';
import { type MatchState, migrateState, summarize } from '../games/match-state.js';
import { readShowFile } from '../shows/show-file.js';
import { ShowsService } from '../shows/shows.service.js';
import { MatchRepository } from './match.repository.js';
import { AppError } from '../../core/errors/app-error.js';
import { ShowService, initialState } from './show.service.js';

/** Save at most this often; a crash loses at most this much. */
export const SAVE_DELAY_MS = 250;

/**
 * Connects the running match (ShowService) to storage: restores the open match on
 * start, saves on change, flushes on shutdown, starts new matches.
 */
@Injectable()
export class MatchService implements OnModuleInit, BeforeApplicationShutdown {
  private readonly logger = new Logger(MatchService.name);
  private matchId?: string;
  private showId?: string;
  private saveTimer?: NodeJS.Timeout;
  private saving = Promise.resolve();
  private starting?: Promise<void>;

  constructor(
    private readonly show: ShowService,
    private readonly shows: ShowsService,
    private readonly matches: MatchRepository,
  ) {}

  async onModuleInit(): Promise<void> {
    this.shows.setInUse(() => this.showId);
    let open = await this.matches.findOpen();
    const migrated = open && migrateState(open.state);
    if (open && !migrated) {
      // Saved by an older version of the app: can't continue it, keep it in history.
      this.logger.warn(`Match ${open.id} is from an older version; starting a new one`);
      await this.matches.end(open.id);
      await this.startMatch(open.showId, restored(open.state).players ?? []);
      open = undefined;
    } else if (open) {
      this.matchId = open.id;
      this.showId = open.showId;
      this.show.load(restored(migrated!));
      this.logger.log(`Continuing match ${open.id} ("${open.state.title}")`);
    } else if (!this.matchId) {
      await this.startMatch(await this.defaultShowId());
    }
    // Subscribe after loading: nothing to save yet.
    this.show.onChange((persist) => persist && this.scheduleSave());
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.flush();
  }

  /** Show of the running match. */
  get currentShowId(): string | undefined {
    return this.showId;
  }

  /**
   * Ends the current match and starts a fresh one of `showId` (default: the same show).
   * Players stay if their team exists in the new show.
   */
  newMatch(showId?: string): Promise<void> {
    // A double click must not start two matches.
    this.starting ??= this.replaceMatch(showId).finally(() => (this.starting = undefined));
    return this.starting;
  }

  /** Ends the match without starting the next one: final scores stay on the screen. */
  endMatch(): Promise<void> {
    this.starting ??= this.finishMatch().finally(() => (this.starting = undefined));
    return this.starting;
  }

  private async finishMatch(): Promise<void> {
    if (!this.matchId) throw new AppError('The match has already ended.');
    this.show.end();
    await this.flush();
    await this.matches.end(this.matchId, summarize(this.show.getState()));
    this.matchId = undefined;
  }

  private async replaceMatch(showId?: string): Promise<void> {
    const show = await this.shows.get(showId ?? this.showId ?? (await this.defaultShowId()));
    if (!show) throw new AppError('Show not found.');
    const teams = new Set(show.teams.map((t) => t.id));
    const players = this.show.getState().players.filter((p) => teams.has(p.teamId));
    const { playerSecrets = {}, confirmedPlayers = [] } = this.show.getState();
    await this.flush();
    if (this.matchId) await this.matches.end(this.matchId, summarize(this.show.getState()));
    await this.startMatch(show.id, players, playerSecrets, confirmedPlayers);
  }

  /** Writes pending changes now. */
  async flush(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = undefined;
      this.save();
    }
    await this.saving;
  }

  private async startMatch(
    showId: string,
    players: MatchState['players'] = [],
    secrets: Record<string, string> = {},
    confirmed: string[] = [],
  ): Promise<void> {
    const show = await this.shows.get(showId);
    if (!show) throw new Error(`Show ${showId} not found.`);
    const match = await this.matches.create(show.id, initialState(show, players, secrets, confirmed));
    this.matchId = match.id;
    this.showId = show.id;
    this.show.load(match.state);
    this.logger.log(`Started match ${match.id} ("${show.title}")`);
  }

  /** Show of the last match if it still exists, else the first show; imports `data/show.json` into an empty DB. */
  private async defaultShowId(): Promise<string> {
    const [last] = await this.matches.listEnded();
    if (last && (await this.shows.get(last.showId))) return last.showId;
    const [first] = await this.shows.list();
    if (first) return first.id;
    const show = await this.shows.importShow(readShowFile());
    this.logger.log(`Imported show "${show.title}"`);
    return show.id;
  }

  private scheduleSave(): void {
    this.saveTimer ??= setTimeout(() => {
      this.saveTimer = undefined;
      this.save();
    }, SAVE_DELAY_MS);
  }

  /** Saves are chained so they never overlap or finish out of order. */
  private save(): void {
    const id = this.matchId;
    if (!id) return;
    const state = this.show.getState();
    this.saving = this.saving
      .then(() => this.matches.saveState(id, state))
      .then(() => this.show.setSaveProblem(undefined))
      .catch((err: unknown) => {
        this.logger.error(`Saving match ${id} failed`, err as Error);
        // The match goes on in memory; the host should know a crash now would lose the latest changes.
        const reason = err instanceof Error ? err.message : String(err);
        this.show.setSaveProblem(`The match could not be saved (${reason}). It goes on, but a crash now would lose the latest changes. Is the disk full?`);
      });
  }
}

/** Nobody is connected right after a restart; phones reconnect and say hello again. */
function restored(state: MatchState): MatchState {
  return { ...state, players: state.players.map((p) => ({ ...p, connected: false })) };
}
