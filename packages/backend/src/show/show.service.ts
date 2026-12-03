import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Player, ShowState } from '@quizzem/shared';
import type { ShowDefinition } from '../db/repositories.js';

/** A command was rejected; the message is shown to the sender. */
export class ShowError extends Error {}

/** After the first buzz arrives, wait this long for presses that were earlier but on a slower network. */
export const BUZZ_WINDOW_MS = 150;
/** A press may claim at most this much network delay. Limits clock-sync errors and cheating. */
export const MAX_CLAIMED_DELAY_MS = 500;

/** Fresh state for a new match of `show`. Game n is worth n points. */
export function initialState(show: ShowDefinition, players: Player[] = []): ShowState {
  if (show.teams.length === 0 || show.games.length === 0) throw new Error(`Show "${show.title}" needs teams and games.`);
  return {
    title: show.title,
    teams: show.teams.map((t) => ({ ...t, score: 0 })),
    players,
    games: show.games.map((g, i) => ({ id: g.id, title: g.title, description: g.description, points: i + 1 })),
    currentGameIndex: 0,
    buzzer: { status: 'closed' },
  };
}

/**
 * The rules of the running match, in memory. Every change notifies the listeners
 * (gateway broadcasts, MatchService saves). Knows nothing about storage.
 */
@Injectable()
export class ShowService {
  private loaded?: ShowState;
  private readonly listeners = new Set<() => void>();
  private buzzerOpenedAt = 0;
  /** playerId → press time (server clock) of buzzes in the current window. */
  private readonly pendingBuzzes = new Map<string, number>();
  private buzzTimer?: NodeJS.Timeout;

  getState(): ShowState {
    if (!this.loaded) throw new Error('No match loaded.');
    return this.loaded;
  }

  private get state(): ShowState {
    return this.getState();
  }

  /** Replaces the whole state (new or restored match). */
  load(state: ShowState): void {
    this.cancelBuzzes();
    this.loaded = state;
    this.changed();
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  hasPlayer(playerId: string): boolean {
    return this.state.players.some((p) => p.id === playerId);
  }

  join(name: unknown, teamId: unknown): Player {
    const trimmed = typeof name === 'string' ? name.trim().slice(0, 24) : '';
    if (!trimmed) throw new ShowError('Please enter a name.');
    this.team(teamId);
    const player: Player = { id: randomUUID(), name: trimmed, teamId: teamId as string, connected: true };
    this.state.players.push(player);
    this.changed();
    return player;
  }

  setConnected(playerId: string, connected: boolean): void {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player || player.connected === connected) return;
    player.connected = connected;
    this.changed();
  }

  removePlayer(playerId: unknown): void {
    this.state.players = this.state.players.filter((p) => p.id !== playerId);
    this.pendingBuzzes.delete(playerId as string);
    if (this.state.buzzer.playerId === playerId) this.state.buzzer = { status: 'open' };
    this.changed();
  }

  /**
   * Records a press. The first arrival starts a short window; when it ends, the earliest
   * press wins. `pressedAt` (server clock, from the phone's clock sync) is clamped to
   * [arrival - MAX_CLAIMED_DELAY_MS, arrival] and to no earlier than the buzzer opened.
   */
  buzz(playerId: string, pressedAt?: unknown): void {
    if (this.state.buzzer.status !== 'open' || this.pendingBuzzes.has(playerId)) return;
    const arrival = Date.now();
    const claimed = typeof pressedAt === 'number' && Number.isFinite(pressedAt) ? pressedAt : arrival;
    const at = Math.min(arrival, Math.max(claimed, arrival - MAX_CLAIMED_DELAY_MS, this.buzzerOpenedAt));
    this.pendingBuzzes.set(playerId, at);
    this.buzzTimer ??= setTimeout(() => this.decideBuzz(), BUZZ_WINDOW_MS);
  }

  openBuzzer(): void {
    this.cancelBuzzes();
    this.buzzerOpenedAt = Date.now();
    this.state.buzzer = { status: 'open' };
    this.changed();
  }

  resetBuzzer(): void {
    this.cancelBuzzes();
    this.state.buzzer = { status: 'closed' };
    this.changed();
  }

  winGame(teamId: unknown): void {
    const team = this.team(teamId);
    const game = this.state.games[this.state.currentGameIndex];
    if (game.winnerTeamId) this.team(game.winnerTeamId).score -= game.points;
    game.winnerTeamId = team.id;
    team.score += game.points;
    this.changed();
  }

  awardPoints(teamId: unknown, points: unknown): void {
    if (typeof points !== 'number' || !Number.isInteger(points)) throw new ShowError('Points must be a whole number.');
    this.team(teamId).score += points;
    this.changed();
  }

  setGame(index: unknown): void {
    if (typeof index !== 'number' || !this.state.games[index]) throw new ShowError('Unknown game.');
    this.cancelBuzzes();
    this.state.currentGameIndex = index;
    this.state.buzzer = { status: 'closed' };
    this.changed();
  }

  private decideBuzz(): void {
    this.buzzTimer = undefined;
    // Ties keep arrival order (Map insertion order + stable sort).
    const [first, second] = [...this.pendingBuzzes].sort((a, b) => a[1] - b[1]);
    this.pendingBuzzes.clear();
    if (!first || this.state.buzzer.status !== 'open') return;
    this.state.buzzer = { status: 'locked', playerId: first[0], leadMs: second ? second[1] - first[1] : undefined };
    this.changed();
  }

  private cancelBuzzes(): void {
    clearTimeout(this.buzzTimer);
    this.buzzTimer = undefined;
    this.pendingBuzzes.clear();
  }

  private team(teamId: unknown) {
    const team = this.state.teams.find((t) => t.id === teamId);
    if (!team) throw new ShowError('Unknown team.');
    return team;
  }

  private changed(): void {
    for (const listener of this.listeners) listener();
  }
}
