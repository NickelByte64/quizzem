import type { ShowListItem, ShowState } from "@quizzem/shared";
import { api } from "@/core/api/api";
import { useState, type JSX, type ReactNode } from "react";
import { Button } from "@/core/ui/button";
import { ConnectionBadge, ErrorToast, FinalScores, GameHeader, MatchBanner } from "@/features/games/show-parts";
import { JokerHost } from "@/features/games/joker";
import { CurrentGame } from "@/features/games/CurrentGame";
import { gameProps } from "@/features/games/game-props";
import { currentGame, gamePointsFor, offlineClass } from "@/features/games/show-helpers";
import { cn } from "@/core/ui/utils";
import { hostPin, setHostPin } from "@/core/api/host-pin";
import { useShow } from "@/core/live/show-client";
import { PinForm } from "@/core/ui/pin-form";
import { HOST_KEYS_HINT, useHostKeys } from "@/core/ui/host-keys";
import { onColor } from "@/core/ui/colors";

export function HostView(): JSX.Element {
  const show = useShow(() => ({ role: "host", pin: hostPin() }));
  const { state, me, status, error, client } = show;
  // With a saved PIN, show the form only once the server says it's wrong (not while connecting).
  const askPin = !hostPin() || (!!error && /PIN/.test(error));

  return (
    <>
      <ConnectionBadge status={status} controls />
      <ErrorToast error={error} />
      <main className={cn("mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 p-4", offlineClass(status))}>
        {state && me?.role === "host" ? (
          <HostControls state={state} show={show} />
        ) : !askPin ? (
          <p className="m-auto opacity-60">Connecting…</p>
        ) : (
          <PinForm
            message={error && /Too many/.test(error) ? error : undefined}
            onSubmit={(pin) => {
              setHostPin(pin);
              client.hello();
            }}
          />
        )}
      </main>
    </>
  );
}

function HostControls({ state, show }: { state: ShowState; show: ReturnType<typeof useShow> }) {
  const { send } = show;
  const game = currentGame(state);
  const props = gameProps(show);
  const last = state.games.length - 1;
  const suggested = state.current.gameLeaderTeamId;
  const offline = state.players.filter((p) => !p.connected).length;
  useHostKeys();

  return (
    <>
      {/* Sticky: on a phone (presenter remote) game navigation and scores stay in reach. */}
      <header className="sticky top-0 z-10 -mx-4 -mt-4 flex flex-col gap-2 border-b bg-background/95 px-4 py-2 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-heading truncate text-xl font-bold sm:text-2xl">{state.title}</h1>
          <nav className="flex shrink-0 flex-wrap justify-end gap-x-3 text-sm underline">
            <a href="/host/shows">Shows</a>
            <a href="/host/questions">Questions</a>
            <a href="/host/tasks">Tasks</a>
            <a href="/host/history">History</a>
            <a href="/screen" target="_blank">
              Screen
            </a>
            <a href="/play" target="_blank">
              Player
            </a>
          </nav>
        </div>
        {!state.ended && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              title="Previous game (←)"
              data-key="prev-game"
              disabled={state.currentGameIndex === 0}
              onClick={() => send("host:setGame", { index: state.currentGameIndex - 1 })}
            >
              ‹
            </Button>
            <span className="min-w-0 flex-1 truncate text-center text-sm font-semibold">
              Game {state.currentGameIndex + 1}/{state.games.length} · {game.title}
            </span>
            <Button
              variant="outline"
              size="icon"
              title="Next game (→)"
              data-key="next-game"
              disabled={state.currentGameIndex === last}
              onClick={() => send("host:setGame", { index: state.currentGameIndex + 1 })}
            >
              ›
            </Button>
            {state.teams.map((team) => (
              <span
                key={team.id}
                title={team.name}
                className="min-w-9 rounded px-2 py-1 text-center font-bold text-white tabular-nums"
                style={onColor(team.color)}
              >
                {team.score}
              </span>
            ))}
          </div>
        )}
      </header>
      {state.saveProblem && (
        <p role="alert" className="rounded bg-destructive px-3 py-2 text-sm font-semibold text-white">
          ⚠ Not saved! {state.saveProblem}
        </p>
      )}

      {state.ended && (
        <Section title="Match ended">
          <FinalScores state={state} />
          <p className="text-center text-sm opacity-70">Saved in the history. Start a new match below.</p>
        </Section>
      )}

      {!state.ended && (
        <>
          <Section title="Game">
            <GameHeader state={state} />
            <div className="flex flex-wrap gap-2">
              {state.teams.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  className={cn(
                    "min-h-12 rounded px-4 py-2 font-semibold text-white",
                    // The game's win rule says this team won: nudge the host to award it.
                    suggested === team.id && !game.winnerTeamId && "animate-pulse",
                  )}
                  style={{
                    ...onColor(team.color),
                    outline: game.winnerTeamId === team.id ? "3px solid currentColor" : undefined,
                  }}
                  onClick={() => send("host:winGame", { teamId: team.id })}
                >
                  {team.name} wins the game (+{gamePointsFor(state, team.id)}){game.winnerTeamId === team.id && " ✓"}
                </button>
              ))}
              {game.winnerTeamId && (
                <Button variant="ghost" className="min-h-12" onClick={() => send("host:clearWinner", {})}>
                  No winner (undo)
                </Button>
              )}
            </div>
            <JokerHost state={state} send={send} />
          </Section>

          <Section title="Current game">
            {props && <CurrentGame slot="Host" {...props} />}
            <p className="hidden text-xs opacity-50 [@media(pointer:fine)]:block">{HOST_KEYS_HINT}</p>
          </Section>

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
        </>
      )}

      <Section title={`Players (${state.players.length})`}>
        {state.players.length === 0 && <p className="opacity-60">Nobody joined yet.</p>}
        {offline > 0 && (
          <Button
            size="sm"
            variant="outline"
            className="self-start"
            onClick={() =>
              confirm(`Remove the ${offline} offline player${offline === 1 ? "" : "s"}? They can join again anytime.`) && send("host:removeOfflinePlayers", {})
            }
          >
            Remove offline players ({offline})
          </Button>
        )}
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

      <div className="flex flex-wrap gap-3">
        <NewMatch show={show} />
        {!state.ended && (
          <Button
            variant="outline"
            onClick={() => confirm("End the match? Final scores go on the screen and into the history.") && show.send("host:endMatch", {})}
          >
            End match
          </Button>
        )}
      </div>
    </>
  );
}

/** Schlag-den-Raab standings; on a tie at the end, pick a game to replay as tiebreak. */
function MatchSection({ state, show }: { state: ShowState; show: ReturnType<typeof useShow> }) {
  const [tiebreak, setTiebreak] = useState(state.games[0]?.id ?? "");
  // "Keep playing" hides the early-finish offer until the match is no longer decided (e.g. a new match).
  const [keepPlaying, setKeepPlaying] = useState(false);
  if (keepPlaying && !state.match.decided) setKeepPlaying(false);
  const early = state.match.decided && !state.match.finished && !keepPlaying;
  return (
    <Section title={`Match · ${state.match.remainingPoints} points left`}>
      <MatchBanner state={state} />
      {early && (
        <div className="flex flex-wrap items-center gap-2">
          <span>Nobody can catch up anymore.</span>
          <Button
            onClick={() =>
              confirm("End the match now? Final scores go on the screen and into the history. This can't be undone.") && show.send("host:endMatch", {})
            }
          >
            End match now
          </Button>
          <Button variant="outline" onClick={() => setKeepPlaying(true)}>
            Keep playing
          </Button>
        </div>
      )}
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

/** Ends the match and starts a new one, of this or another show. */
function NewMatch({ show }: { show: ReturnType<typeof useShow> }) {
  const [shows, setShows] = useState<ShowListItem[]>();
  const [showId, setShowId] = useState("");
  const [error, setError] = useState<string>();

  async function open() {
    try {
      const list = await api<ShowListItem[]>("GET", "/shows");
      setShows(list);
      setShowId(list.find((s) => s.inUse)?.id ?? list[0]?.id ?? "");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!shows) {
    return (
      <div className="flex items-center gap-3">
        <Button variant="destructive" onClick={() => void open()}>
          New match…
        </Button>
        {error && <span className="text-sm text-destructive">{error}</span>}
      </div>
    );
  }
  return (
    <Section title="New match">
      <p className="text-sm opacity-70">
        Scores and games start over; the current match is kept in history. Players stay if their team exists in the chosen show.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <select className="h-10 flex-1 rounded border px-2" value={showId} onChange={(e) => setShowId(e.target.value)}>
          {shows.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title} ({s.games} games){s.inUse ? " · current" : ""}
            </option>
          ))}
        </select>
        <Button
          variant="destructive"
          disabled={!showId}
          onClick={() => {
            show.send("host:newMatch", { showId });
            setShows(undefined);
          }}
        >
          Start
        </Button>
        <Button variant="outline" onClick={() => setShows(undefined)}>
          Cancel
        </Button>
      </div>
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
