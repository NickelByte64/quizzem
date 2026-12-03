import type { ShowState, Team } from "@quizzem/shared";
import { currentGame } from "@/lib/show-helpers";
import { cn } from "@/lib/utils";

/** Shared display pieces for screen, play and host. */

export function GameHeader({ state, className }: { state: ShowState; className?: string }) {
  const game = currentGame(state);
  return (
    <div className={cn("text-center", className)}>
      <p className="text-sm tracking-widest uppercase opacity-70">
        Game {state.currentGameIndex + 1} of {state.games.length} · {game.points}{" "}
        {game.points === 1 ? "point" : "points"}
      </p>
      <h2 className="font-heading text-3xl font-bold">{game.title}</h2>
      {game.description && <p className="mt-1 opacity-80">{game.description}</p>}
    </div>
  );
}

export function TeamScore({ team, big }: { team: Team; big?: boolean }) {
  return (
    <div
      className="flex flex-col items-center rounded-lg px-6 py-3 text-white"
      style={{ backgroundColor: team.color }}
    >
      <span className={cn("font-semibold", big ? "text-2xl" : "text-sm")}>{team.name}</span>
      <span className={cn("font-heading font-bold tabular-nums", big ? "text-7xl" : "text-3xl")}>
        {team.score}
      </span>
    </div>
  );
}

export function Scoreboard({ state, big }: { state: ShowState; big?: boolean }) {
  return (
    <div className="flex flex-wrap justify-center gap-4">
      {state.teams.map((team) => (
        <TeamScore key={team.id} team={team} big={big} />
      ))}
    </div>
  );
}

export function ConnectionBadge({ status }: { status: string }) {
  if (status === "open") return null;
  return (
    <div className="fixed top-2 right-2 rounded bg-amber-500 px-2 py-1 text-xs font-semibold text-black">
      {status === "connecting" ? "Connecting…" : "Offline – reconnecting"}
    </div>
  );
}

export function ErrorToast({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 rounded bg-destructive px-4 py-2 text-sm text-white">
      {error}
    </div>
  );
}
