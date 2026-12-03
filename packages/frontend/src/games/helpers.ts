import type { MediaRef, Me, ShowState, Team } from "@quizzem/shared";
import { useEffect, useState } from "react";

export function teamById(state: ShowState, teamId: string | null | undefined): Team | undefined {
  return state.teams.find((t) => t.id === teamId);
}

export function playerName(state: ShowState, playerId: string): string {
  return state.players.find((p) => p.id === playerId)?.name ?? "?";
}

export function myTeam(state: ShowState, me: Me): Team | undefined {
  const player = state.players.find((p) => p.id === me.playerId);
  return teamById(state, player?.teamId);
}

/** Re-renders every `ms` while mounted. */
export function useTick(ms = 200): void {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), ms);
    return () => window.clearInterval(id);
  }, [ms]);
}

export type MediaAction = "play" | "pause" | "restart";

export const mediaUrl = (ref: MediaRef) => `/media/${ref.id}`;
