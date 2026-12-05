import { Controller, Delete, Get, HttpCode, NotFoundException, Param, UseGuards } from '@nestjs/common';
import type { MatchDetail, MatchListItem } from '@quizzem/shared';
import { HostPinGuard } from '../../core/auth/host-pin.guard.js';
import { type EndedMatch, MatchRepository } from './match.repository.js';

/** Past (ended) matches. */
@Controller('api/matches')
@UseGuards(HostPinGuard)
export class HistoryController {
  constructor(private readonly matches: MatchRepository) {}

  @Get()
  async list(): Promise<MatchListItem[]> {
    return (await this.matches.listEnded()).map(toItem);
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<MatchDetail> {
    const match = await this.matches.getEnded(id);
    if (!match) throw new NotFoundException('Match not found.');
    // Older saved states may lack fields: read defensively.
    const state = match.state as Partial<typeof match.state>;
    const games = state.games ?? [];
    const players = state.players ?? [];
    return {
      ...toItem(match),
      games: games.map((g) => ({
        title: g.title,
        type: g.type,
        points: g.points,
        winnerTeamId: g.winnerTeamId,
        tiebreak: g.tiebreak,
        ...jokerTeamIds(state.jokers, g.id),
      })),
      ...(state.joker ? { joker: state.joker.kind } : {}),
      players: players.map((p) => ({ name: p.name, teamId: p.teamId })),
    };
  }

  @Delete(':id')
  @HttpCode(204)
  async delete(@Param('id') id: string): Promise<void> {
    if (!(await this.matches.delete(id))) throw new NotFoundException('Match not found (or still running).');
  }
}

function toItem(m: Omit<EndedMatch, 'state'>): MatchListItem {
  return {
    id: m.id,
    showId: m.showId,
    title: m.summary.title,
    startedAt: m.startedAt,
    endedAt: m.endedAt,
    teams: m.summary.teams,
    winnerTeamId: m.summary.winnerTeamId,
  };
}

/** Teams that played their joker on game `gameId`. */
function jokerTeamIds(jokers: Record<string, string> | undefined, gameId: string): { jokerTeamIds?: string[] } {
  const ids = Object.entries(jokers ?? {})
    .filter(([, id]) => id === gameId)
    .map(([teamId]) => teamId);
  return ids.length ? { jokerTeamIds: ids } : {};
}
