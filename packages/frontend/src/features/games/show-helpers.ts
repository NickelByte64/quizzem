import type { ShowState } from "@quizzem/shared";

export function currentGame(state: ShowState) {
  return state.games[state.currentGameIndex];
}

/** What winning the current game is worth to a team (twice with its double joker on it). */
export function gamePointsFor(state: ShowState, teamId: string): number {
  const game = currentGame(state);
  return game.points * (state.joker?.kind === "double" && game.jokerTeamIds?.includes(teamId) ? 2 : 1);
}

/** For the controls while not connected: dimmed and not clickable (taps would get lost). */
export const offlineClass = (status: string) => (status === "open" ? undefined : "pointer-events-none opacity-50");
