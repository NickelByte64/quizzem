import {
  type BeforeApplicationShutdown,
  Injectable,
  Logger,
  type OnModuleInit,
} from '@nestjs/common';
import { type MatchState, STATE_VERSION } from '../games/match-state.js';
import { MatchRepository, ShowRepository } from '../db/repositories.js';
import { readShowFile } from './show-file.js';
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
    private readonly shows: ShowRepository,
    private readonly matches: MatchRepository,
  ) {}

  async onModuleInit(): Promise<void> {
    let open = await this.matches.findOpen();
    if (open && open.state.version !== STATE_VERSION) {
      // Saved by an older version of the app: can't continue it, keep it in history.
      this.logger.warn(`Match ${open.id} is from an older version; starting a new one`);
      await this.matches.end(open.id);
      await this.startMatch(open.showId, restored(open.state).players ?? []);
      open = undefined;
    } else if (open) {
      this.matchId = open.id;
      this.showId = open.showId;
      this.show.load(restored(open.state));
      this.logger.log(`Continuing match ${open.id} ("${open.state.title}")`);
    } else if (!this.matchId) {
      await this.startMatch(await this.defaultShowId());
    }
    // Subscribe after loading: nothing to save yet.
    this.show.onChange(() => this.scheduleSave());
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.flush();
  }

  /** Ends the current match and starts a fresh one of the same show. Players stay. */
  newMatch(): Promise<void> {
    // A double click must not start two matches.
    this.starting ??= this.replaceMatch().finally(() => (this.starting = undefined));
    return this.starting;
  }

  private async replaceMatch(): Promise<void> {
    await this.flush();
    if (this.matchId) await this.matches.end(this.matchId);
    await this.startMatch(this.showId ?? (await this.defaultShowId()), this.show.getState().players);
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

  private async startMatch(showId: string, players: MatchState['players'] = []): Promise<void> {
    const show = await this.shows.get(showId);
    if (!show) throw new Error(`Show ${showId} not found.`);
    const match = await this.matches.create(show.id, initialState(show, players));
    this.matchId = match.id;
    this.showId = show.id;
    this.show.load(match.state);
    this.logger.log(`Started match ${match.id} ("${show.title}")`);
  }

  /** First show in the DB; imports `data/show.json` into an empty DB. */
  private async defaultShowId(): Promise<string> {
    const [first] = await this.shows.list();
    if (first) return first.id;
    const show = await this.shows.create(readShowFile());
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
      .catch((err: unknown) => this.logger.error(`Saving match ${id} failed`, err as Error));
  }
}

/** Nobody is connected right after a restart; phones reconnect and say hello again. */
function restored(state: MatchState): MatchState {
  return { ...state, players: state.players.map((p) => ({ ...p, connected: false })) };
}
