import type { ShowState } from "@quizzem/shared";
import { useEffect, useRef } from "react";
import type { ShowClient } from "@/core/live/show-client";
import { sounds } from "@/core/ui/sounds";

/** Server time when the current countdown ends: timed answers or a physical game's countdown. */
function countdownEnd(state: ShowState): number | undefined {
  const view = state.current;
  if (state.ended) return undefined;
  if (
    (view.type === "choice" || view.type === "estimate" || view.type === "text" || view.type === "map" || view.type === "order" || view.type === "match") &&
    view.phase === "asking"
  ) {
    return view.deadline;
  }
  if ((view.type === "buzzer" || view.type === "board") && view.phase === "asking" && view.buzzer.status === "locked") {
    return view.buzzer.deadline;
  }
  if (view.type === "physical" && view.timer.mode === "countdown" && view.timer.running && view.timer.startedAt) {
    return view.timer.startedAt + view.timer.seconds * 1000 - view.timer.elapsedMs;
  }
  return undefined;
}

/** Plays show sounds on the screen when the state changes (buzz, round/game/match won, countdown). */
export function useScreenSounds(state: ShowState | undefined, client: ShowClient): void {
  const prev = useRef<ShowState | undefined>(undefined);

  useEffect(() => {
    const before = prev.current;
    prev.current = state;
    if (!state || !before) return;
    if (state.ended && !before.ended) return sounds.fanfare();
    if (state.match.decided && !before.match.decided) return sounds.fanfare();
    if (state.games.some((g, i) => g.winnerTeamId && g.winnerTeamId !== before.games[i]?.winnerTeamId)) return sounds.game();
    const newMatchPoint = state.match.matchPointTeamIds.some((id) => !before.match.matchPointTeamIds?.includes(id));
    if (newMatchPoint) return sounds.matchPoint();
    if (state.currentGameIndex !== before.currentGameIndex) return;

    const now = state.current;
    const old = before.current;
    if ((now.type === "buzzer" || now.type === "board") && (old.type === "buzzer" || old.type === "board")) {
      if (now.buzzer.status === "locked" && old.buzzer.status !== "locked") return sounds.buzz();
      if (now.lockedTeams.length > old.lockedTeams.length) return sounds.wrong();
    }
    const winner = now.results[now.round];
    if (now.round === old.round && winner && winner !== old.results[old.round]) return sounds.round();
    // A round that scored for several teams (steal with 3+ teams) has no single winner.
    if (now.round === old.round && now.results.length > old.results.length && JSON.stringify(now.points) !== JSON.stringify(old.points)) sounds.round();
  }, [state]);

  const deadline = state && countdownEnd(state);
  useEffect(() => {
    if (!deadline) return;
    let last: number | undefined;
    const timer = setInterval(() => {
      const left = Math.ceil((deadline - (client.clock.toServerTime() ?? Date.now())) / 1000);
      if (last === undefined && left <= 0) return clearInterval(timer); // joined after it ran out
      if (left !== last && left >= 1 && left <= 5) sounds.tick();
      if (left <= 0) {
        sounds.timeUp();
        clearInterval(timer);
      }
      last = left;
    }, 100);
    return () => clearInterval(timer);
  }, [deadline, client]);
}
