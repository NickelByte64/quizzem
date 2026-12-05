import type { Me, ShowState, Team } from "@quizzem/shared";
import { useEffect, useRef, useState } from "react";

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

/**
 * Server time, refreshed every `ms`. Kept in state: the React Compiler memoizes `serverNow()` calls in render,
 * so a component that only re-renders on a timer would otherwise show a stale time.
 */
export function useServerNow(serverNow: () => number, ms = 200): number {
  const latest = useRef(serverNow);
  useEffect(() => {
    latest.current = serverNow;
  });
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const id = window.setInterval(() => setNow(latest.current()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

export type MediaAction = "play" | "pause" | "restart";

export { mediaUrl } from "@/core/api/media";
