import type { ShowState } from "@quizzem/shared";
import { useState, type JSX, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ConnectionBadge, ErrorToast, GameHeader, MatchBanner } from "@/components/show-parts";
import { CurrentGame } from "@/games/CurrentGame";
import { gameProps } from "@/lib/game-props";
import { currentGame } from "@/lib/show-helpers";
import { cn } from "@/lib/utils";
import { storage, useShow } from "@/lib/show-client";

const PIN_KEY = "quizzem.hostPin";

/** `/host?pin=…` stores the PIN and removes it from the address bar. */
function hostPin(): string | undefined {
  const fromUrl = new URLSearchParams(location.search).get("pin");
  if (fromUrl) {
    storage.set(PIN_KEY, fromUrl);
    history.replaceState(null, "", location.pathname);
  }
  return storage.get(PIN_KEY);
}

export function HostView(): JSX.Element {
  const show = useShow(() => ({ role: "host", pin: hostPin() }));
  const { state, me, status, error, client } = show;

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 p-4">
      <ConnectionBadge status={status} />
      <ErrorToast error={error} />
      {state && me?.role === "host" ? (
        <HostControls state={state} show={show} />
      ) : (
        <PinForm
          onSubmit={(pin) => {
            storage.set(PIN_KEY, pin);
            client.hello();
          }}
        />
      )}
    </main>
  );
}

function PinForm({ onSubmit }: { onSubmit: (pin: string) => void }) {
  const [pin, setPin] = useState("");
  return (
    <form
      className="m-auto flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(pin);
      }}
    >
      <h1 className="font-heading text-2xl font-bold">Host login</h1>
      <input
        className="h-10 rounded border border-input px-3"
        type="password"
        placeholder="PIN"
        value={pin}
        onChange={(e) => setPin(e.target.value)}
      />
      <Button type="submit">Enter</Button>
    </form>
  );
}

function HostControls({ state, show }: { state: ShowState; show: ReturnType<typeof useShow> }) {
  const { send } = show;
  const game = currentGame(state);
  const props = gameProps(show);
  const last = state.games.length - 1;
  const suggested = state.current.gameLeaderTeamId;

  return (
    <>
      <header className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-bold">{state.title}</h1>
        <nav className="flex gap-3 text-sm underline">
          <a href="/screen" target="_blank">
            Screen
          </a>
          <a href="/play" target="_blank">
            Player
          </a>
        </nav>
      </header>

      <Section title="Game">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            disabled={state.currentGameIndex === 0}
            onClick={() => send("host:setGame", { index: state.currentGameIndex - 1 })}
          >
            ‹ Prev
          </Button>
          <GameHeader state={state} className="flex-1" />
          <Button
            variant="outline"
            disabled={state.currentGameIndex === last}
            onClick={() => send("host:setGame", { index: state.currentGameIndex + 1 })}
          >
            Next ›
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {state.teams.map((team) => (
            <button
              key={team.id}
              type="button"
              className={cn(
                "rounded px-4 py-2 font-semibold text-white",
                // The game's win rule says this team won: nudge the host to award it.
                suggested === team.id && !game.winnerTeamId && "animate-pulse",
              )}
              style={{
                backgroundColor: team.color,
                outline: game.winnerTeamId === team.id ? "3px solid currentColor" : undefined,
              }}
              onClick={() => send("host:winGame", { teamId: team.id })}
            >
              {team.name} wins the game (+{game.points}){game.winnerTeamId === team.id && " ✓"}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Current game">{props && <CurrentGame slot="Host" {...props} />}</Section>

      <MatchSection state={state} show={show} />

      <Section title="Scores">
        {state.teams.map((team) => (
          <div key={team.id} className="flex items-center gap-3">
            <span className="w-32 font-semibold" style={{ color: team.color }}>
              {team.name}
            </span>
            <span className="w-12 text-right text-2xl font-bold tabular-nums">{team.score}</span>
            <Button size="sm" variant="outline" onClick={() => send("host:awardPoints", { teamId: team.id, points: -1 })}>
              −1
            </Button>
            <Button size="sm" variant="outline" onClick={() => send("host:awardPoints", { teamId: team.id, points: 1 })}>
              +1
            </Button>
          </div>
        ))}
      </Section>

      <Section title={`Players (${state.players.length})`}>
        {state.players.length === 0 && <p className="opacity-60">Nobody joined yet.</p>}
        {state.players.map((p) => {
          const team = state.teams.find((t) => t.id === p.teamId);
          return (
            <div key={p.id} className="flex items-center gap-3">
              <span className={p.connected ? "text-green-600" : "text-muted-foreground"}>●</span>
              <span className="flex-1">{p.name}</span>
              <span style={{ color: team?.color }}>{team?.name}</span>
              <Button size="xs" variant="ghost" onClick={() => send("host:removePlayer", { playerId: p.id })}>
                Remove
              </Button>
            </div>
          );
        })}
      </Section>

      <Button
        variant="destructive"
        className="self-start"
        onClick={() => confirm("Start a new match? Scores and games start over, players stay. The current match is kept in history.") && send("host:newMatch", {})}
      >
        New match
      </Button>
    </>
  );
}

/** Schlag-den-Raab standings; on a tie at the end, pick a game to replay as tiebreak. */
function MatchSection({ state, show }: { state: ShowState; show: ReturnType<typeof useShow> }) {
  const [tiebreak, setTiebreak] = useState(state.games[0]?.id ?? "");
  return (
    <Section title={`Match · ${state.match.remainingPoints} points left`}>
      <MatchBanner state={state} />
      {state.match.tie && (
        <div className="flex flex-wrap items-center gap-2">
          <span>Tiebreak with:</span>
          <select className="h-9 rounded border px-2" value={tiebreak} onChange={(e) => setTiebreak(e.target.value)}>
            {state.games
              .filter((g) => !g.tiebreak)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
          </select>
          <Button onClick={() => show.send("host:addTiebreak", { gameId: tiebreak })}>Add tiebreak</Button>
        </div>
      )}
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border p-4">
      <h2 className="text-xs font-semibold tracking-widest uppercase opacity-60">{title}</h2>
      {children}
    </section>
  );
}
