import type { Me, RoundsView, ShowState, Team } from "@quizzem/shared";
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

/** On the phone after a round: who won it, from the player's point of view. */
export function roundResultText({ view, state, me }: { view: RoundsView; state: ShowState; me: Me }): string {
  const winner = teamById(state, view.results[view.round]);
  if (!winner) return "Nobody wins this round.";
  return winner.id === myTeam(state, me)?.id ? "Your team wins this round!" : `${winner.name} wins this round.`;
}

/**
 * Server time, refreshed every `ms` (`null`: not now, e.g. no deadline; saves re-renders on phones). Kept in state:
 * the React Compiler memoizes `serverNow()` calls in render, so a component that only re-renders on a timer would
 * otherwise show a stale time.
 */
export function useServerNow(serverNow: () => number, ms: number | null = 200): number {
  const latest = useRef(serverNow);
  useEffect(() => {
    latest.current = serverNow;
  });
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (ms === null) return;
    setNow(latest.current());
    const id = window.setInterval(() => setNow(latest.current()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

/**
 * Whether answers can still be given: the round is asking and (if timed) the deadline hasn't passed. Ticks while a
 * deadline runs, so inputs close on time, not only when the server's next message arrives.
 */
export function useAnswersOpen(view: { phase: string; deadline?: number }, serverNow: () => number): boolean {
  const asking = view.phase === "asking";
  const now = useServerNow(serverNow, asking && view.deadline ? 250 : null);
  return asking && (!view.deadline || now < view.deadline);
}

export type MediaAction = "play" | "pause" | "restart";

export { mediaUrl } from "@/core/api/media";
