import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Player, ShowState } from '@quizzem/shared';
import { SHOW_CONFIG, type ShowConfig } from './show.config.js';

/** A command was rejected; the message is shown to the sender. */
export class ShowError extends Error {}

/** Holds the show state in memory. Every change notifies the listeners. */
@Injectable()
export class ShowService {
  private state: ShowState;
  private readonly listeners = new Set<() => void>();

  constructor(@Inject(SHOW_CONFIG) private readonly config: ShowConfig) {
    this.state = this.initialState();
  }

  getState(): ShowState {
    return this.state;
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
    if (this.state.buzzer.playerId === playerId) this.state.buzzer = { status: 'open' };
    this.changed();
  }

  /** Returns true if this player was first. */
  buzz(playerId: string): boolean {
    if (this.state.buzzer.status !== 'open') return false;
    this.state.buzzer = { status: 'locked', playerId };
    this.changed();
    return true;
  }

  openBuzzer(): void {
    this.state.buzzer = { status: 'open' };
    this.changed();
  }

  resetBuzzer(): void {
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
    this.state.currentGameIndex = index;
    this.state.buzzer = { status: 'closed' };
    this.changed();
  }

  /** New scores and games; players stay. */
  resetShow(): void {
    const players = this.state.players;
    this.state = { ...this.initialState(), players };
    this.changed();
  }

  private team(teamId: unknown) {
    const team = this.state.teams.find((t) => t.id === teamId);
    if (!team) throw new ShowError('Unknown team.');
    return team;
  }

  private initialState(): ShowState {
    return {
      title: this.config.title,
      teams: this.config.teams.map((t) => ({ ...t, score: 0 })),
      players: [],
      games: this.config.games.map((g, i) => ({ id: `g${i + 1}`, ...g, points: i + 1 })),
      currentGameIndex: 0,
      buzzer: { status: 'closed' },
    };
  }

  private changed(): void {
    for (const listener of this.listeners) listener();
  }
}
