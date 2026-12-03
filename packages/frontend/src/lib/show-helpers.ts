import type { ShowState } from "@quizzem/shared";

export function currentGame(state: ShowState) {
  return state.games[state.currentGameIndex];
}

export function buzzedPlayer(state: ShowState) {
  const player = state.players.find((p) => p.id === state.buzzer.playerId);
  const team = state.teams.find((t) => t.id === player?.teamId);
  return player && team ? { player, team } : undefined;
}
