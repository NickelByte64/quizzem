import type { ShowState } from "@quizzem/shared";

export function currentGame(state: ShowState) {
  return state.games[state.currentGameIndex];
}
