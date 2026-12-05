import type { ShowState } from "@quizzem/shared";
import { useEffect, useState, type JSX } from "react";
import { ConnectionBadge, ErrorToast, FinalScores, GameHeader } from "@/features/games/show-parts";
import { cn } from "@/core/ui/utils";
import { offlineClass } from "@/features/games/show-helpers";
import { type GameProps } from "@/features/games/common";
import { myTeam } from "@/features/games/helpers";
import { CurrentGame } from "@/features/games/CurrentGame";
import { gameProps } from "@/features/games/game-props";
import { JokerRequest } from "@/features/games/joker";
import type { ShowClient } from "@/core/live/show-client";
import { storage, useShow } from "@/core/live/show-client";
import { type KeepAwake, useWakeLock } from "@/core/ui/wake-lock";
import { onColor } from "@/core/ui/colors";

const PLAYER_KEY = "quizzem.playerId";
/** Proves on reconnect that this phone is that player (ids are public). */
const SECRET_KEY = "quizzem.playerSecret";
/** Prefills the join form, e.g. after the host switched to a show without your team. */
const NAME_KEY = "quizzem.name";

export function PlayView(): JSX.Element {
  const show = useShow(() => ({ role: "player", playerId: storage.get(PLAYER_KEY), secret: storage.get(SECRET_KEY) }));
  const { state, me, send } = show;
  const props = gameProps(show);
  const keepAwake = useWakeLock();

  // Remember who we are, so a reload or reconnect keeps the player.
  const { client } = show;
  useEffect(() => {
    if (me?.playerId) storage.set(PLAYER_KEY, me.playerId);
    if (me?.secret && me.secret !== storage.get(SECRET_KEY)) {
      storage.set(SECRET_KEY, me.secret);
      // Send it back right away: that tells the server this page keeps it, and only then is it required.
      client.hello();
    }
  }, [me?.playerId, me?.secret, client]);

  return (
    <>
      <ConnectionBadge status={show.status} controls />
      <ErrorToast error={show.error} />
      <main className={cn("flex min-h-dvh flex-col p-4 select-none", offlineClass(show.status))}>
        {!state ? (
          <p className="m-auto opacity-70">Connecting…</p>
        ) : me?.playerId && props ? (
          <Controller {...props} send={send} />
        ) : (
          <JoinForm
            state={state}
            keepAwake={keepAwake}
            onJoin={(name, teamId) => {
              storage.set(NAME_KEY, name.trim());
              send("join", { name, teamId });
            }}
          />
        )}
      </main>
    </>
  );
}

function JoinForm(props: { state: ShowState; keepAwake: KeepAwake; onJoin: (name: string, teamId: string) => void }) {
  const [name, setName] = useState(() => storage.get(NAME_KEY) ?? "");
  return (
    <form className="m-auto flex w-full max-w-sm flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
      <h1 className="font-heading text-center text-3xl font-bold">{props.state.title}</h1>
      <input
        className="h-12 rounded border border-input bg-background px-3 text-lg"
        placeholder="Your name"
        maxLength={24}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <p className="text-sm opacity-70">Pick your team:</p>
      {props.state.teams.map((team) => (
        <button
          key={team.id}
          type="submit"
          disabled={!name.trim()}
          className="h-14 rounded-lg text-lg font-semibold text-white disabled:opacity-40"
          style={onColor(team.color)}
          onClick={() => props.onJoin(name, team.id)}
        >
          Join {team.name}
        </button>
      ))}
      {/* The phone can't promise to stay on over plain http (see useWakeLock). */}
      {props.keepAwake !== "lock" && (
        <p className="rounded-lg bg-muted px-3 py-2 text-center text-sm">
          💡 Keep this page open tonight and turn off auto-lock (Settings → Display), so your screen doesn't go dark in the middle of a buzz.
        </p>
      )}
    </form>
  );
}

function Controller(props: GameProps & { send: ShowClient["send"] }) {
  const { state, me } = props;
  const player = state.players.find((p) => p.id === me.playerId);
  const team = myTeam(state, me);
  return (
    <div className="flex flex-1 flex-col items-center gap-6">
      <div className="flex w-full items-center justify-between">
        <span className="font-semibold">{player?.name}</span>
        {team && (
          <span className="rounded px-3 py-1 text-sm font-semibold text-white" style={onColor(team.color)}>
            {team.name} · {team.score}
          </span>
        )}
      </div>
      {state.ended ? (
        <div className="m-auto">
          <FinalScores state={state} />
        </div>
      ) : (
        <>
          <GameHeader state={state} />
          <JokerRequest state={state} me={me} send={props.send} />
          <CurrentGame slot="Player" {...props} />
        </>
      )}
    </div>
  );
}
