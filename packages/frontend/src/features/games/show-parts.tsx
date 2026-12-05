import type { ShowState, Team } from "@quizzem/shared";
import { GAME_UI } from "@/features/games/registry";
import { currentGame } from "@/features/games/show-helpers";
import { cn } from "@/core/ui/utils";
import { Confetti } from "@/core/ui/effects";
import { JokerBanner } from "@/features/games/joker";

/** Shared display pieces for screen, play and host. */

export function GameHeader({ state, className, big }: { state: ShowState; className?: string; big?: boolean }) {
  const game = currentGame(state);
  return (
    <div className={cn("text-center", className)}>
      <p className="text-sm tracking-widest uppercase opacity-70">
        {game.tiebreak ? "Tiebreak" : `Game ${state.currentGameIndex + 1} of ${state.games.length}`} ·{" "}
        {GAME_UI[game.type].label} · {game.points} {game.points === 1 ? "point" : "points"}
      </p>
      <h2 className="font-heading text-3xl font-bold">{game.title}</h2>
      {game.description && <p className="mt-1 opacity-80">{game.description}</p>}
      <MatchPoint state={state} />
      <JokerBanner state={state} big={big} />
    </div>
  );
}

/** "Matchball": winning this game decides the match for these teams. */
export function MatchPoint({ state }: { state: ShowState }) {
  const teams = state.teams.filter((t) => state.match.matchPointTeamIds?.includes(t.id));
  if (teams.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap justify-center gap-2">
      {teams.map((team) => (
        <span
          key={team.id}
          className="animate-in zoom-in rounded-full px-3 py-0.5 text-sm font-black tracking-widest text-white uppercase duration-500"
          style={{ backgroundColor: team.color }}
        >
          Matchball {team.name}
        </span>
      ))}
    </div>
  );
}

/** `joker`: the team still has its joker (a card in the corner). */
export function TeamScore({ team, big, joker }: { team: Team; big?: boolean; joker?: boolean }) {
  return (
    <div
      className="relative flex flex-col items-center rounded-lg px-6 py-3 text-white"
      style={{ backgroundColor: team.color }}
    >
      {joker && (
        <span title="Joker still available" className={cn("absolute -top-2 -right-2 rounded bg-white px-1 shadow", big ? "text-2xl" : "text-sm")}>
          🃏
        </span>
      )}
      <span className={cn("font-semibold", big ? "text-2xl" : "text-sm")}>{team.name}</span>
      {/* Remounts on change: the new score pops in. */}
      <span key={team.score} className={cn("font-heading font-bold tabular-nums animate-in zoom-in-50 duration-500", big ? "text-7xl" : "text-3xl")}>
        {team.score}
      </span>
    </div>
  );
}

export function Scoreboard({ state, big }: { state: ShowState; big?: boolean }) {
  return (
    <div className="flex flex-wrap justify-center gap-4">
      {state.teams.map((team) => (
        <TeamScore key={team.id} team={team} big={big} joker={!!state.joker && !state.joker.used[team.id]} />
      ))}
    </div>
  );
}

/** A bar across the top while not connected; above everything (also the host's sticky header). */
export function ConnectionBadge({ status, controls }: { status: string; controls?: boolean }) {
  if (status === "open") return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-50 animate-pulse bg-amber-500 px-2 py-1.5 text-center text-sm font-semibold text-black">
      {status === "connecting" ? "Connecting…" : "Offline – reconnecting…"}
      {controls && " Taps don't count right now."}
    </div>
  );
}

export function ErrorToast({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <div role="alert" className="fixed bottom-4 left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2 rounded bg-destructive px-4 py-2 text-center text-sm text-white">
      {error}
    </div>
  );
}

/** Schlag-den-Raab state of the match: who leads, decided, tie. */
export function MatchBanner({ state, big }: { state: ShowState; big?: boolean }) {
  const { match } = state;
  const leader = state.teams.find((t) => t.id === match.leaderTeamId);
  const text = match.tie
    ? "Tie! A tiebreak decides."
    : match.decided && leader
      ? match.finished
        ? `${leader.name} wins the match!`
        : `${leader.name} can no longer be caught – match decided!`
      : leader
        ? `${leader.name} leads · ${match.remainingPoints} points still to play`
        : `${match.remainingPoints} points still to play`;
  const highlight = match.tie || match.decided;
  return (
    <p
      className={cn("rounded px-4 py-2 text-center font-semibold", big ? "text-3xl" : "text-base", highlight && "text-white")}
      style={{ backgroundColor: highlight ? (leader?.color ?? "#a16207") : undefined }}
    >
      {text}
    </p>
  );
}

/** End of the match: winner and final scores, best first. */
export function FinalScores({ state, big }: { state: ShowState; big?: boolean }) {
  const ranked = [...state.teams].sort((a, b) => b.score - a.score);
  const winner = state.teams.find((t) => t.id === state.match.leaderTeamId);
  return (
    <div className="flex flex-col items-center gap-6 text-center">
      {big && winner && <Confetti colors={[winner.color, "#facc15", "#ffffff"]} />}
      <p
        className={cn("font-heading font-black animate-in zoom-in-50 fade-in duration-700", big ? "text-7xl" : "text-3xl")}
        style={{ color: winner?.color }}
      >
        {winner ? `🏆 ${winner.name} wins!` : "It's a tie!"}
      </p>
      <div className="flex flex-wrap items-end justify-center gap-4">
        {ranked.map((team, i) => (
          <div key={team.id} className={cn(i === 0 && winner && "scale-110")}>
            <TeamScore team={team} big={big} />
          </div>
        ))}
      </div>
    </div>
  );
}
