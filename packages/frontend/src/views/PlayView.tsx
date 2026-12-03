import type { ShowState } from "@quizzem/shared";
import { useEffect, useState, type JSX, type PointerEvent } from "react";
import { ConnectionBadge, ErrorToast, GameHeader } from "@/components/show-parts";
import { buzzedPlayer } from "@/lib/show-helpers";
import { storage, useShow } from "@/lib/show-client";

const PLAYER_KEY = "quizzem.playerId";

export function PlayView(): JSX.Element {
  const show = useShow(() => ({ role: "player", playerId: storage.get(PLAYER_KEY) }));
  const { state, me, send, client } = show;

  // Remember who we are, so a reload or reconnect keeps the player.
  useEffect(() => {
    if (me?.playerId) storage.set(PLAYER_KEY, me.playerId);
  }, [me?.playerId]);

  return (
    <main className="flex min-h-dvh flex-col p-4 select-none">
      <ConnectionBadge status={show.status} />
      <ErrorToast error={show.error} />
      {!state ? (
        <p className="m-auto opacity-70">Connecting…</p>
      ) : me?.playerId ? (
        <Controller
          state={state}
          playerId={me.playerId}
          // Time of the touch itself, on the server clock: network delay doesn't count.
          onBuzz={(timeStamp) => send("buzz", { pressedAt: client.clock.toServerTime(timeStamp) })}
        />
      ) : (
        <JoinForm state={state} onJoin={(name, teamId) => send("join", { name, teamId })} />
      )}
    </main>
  );
}

function JoinForm(props: { state: ShowState; onJoin: (name: string, teamId: string) => void }) {
  const [name, setName] = useState("");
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
          style={{ backgroundColor: team.color }}
          onClick={() => props.onJoin(name, team.id)}
        >
          Join {team.name}
        </button>
      ))}
    </form>
  );
}

function Controller(props: { state: ShowState; playerId: string; onBuzz: (timeStamp: number) => void }) {
  const { state, playerId } = props;
  const player = state.players.find((p) => p.id === playerId);
  const team = state.teams.find((t) => t.id === player?.teamId);
  const buzzed = buzzedPlayer(state);
  const open = state.buzzer.status === "open";
  // Pressed while open; the server decides ~150 ms later.
  const [pressed, setPressed] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setPressed(false);
  }

  function buzz(e: PointerEvent) {
    if (pressed) return;
    setPressed(true);
    navigator.vibrate?.(80);
    props.onBuzz(e.timeStamp);
  }

  return (
    <div className="flex flex-1 flex-col items-center gap-6">
      <div className="flex w-full items-center justify-between">
        <span className="font-semibold">{player?.name}</span>
        {team && (
          <span className="rounded px-3 py-1 text-sm font-semibold text-white" style={{ backgroundColor: team.color }}>
            {team.name} · {team.score}
          </span>
        )}
      </div>
      <GameHeader state={state} />
      <div className="flex flex-1 flex-col items-center justify-center gap-6">
        <button
          type="button"
          disabled={!open}
          onPointerDown={buzz}
          className="size-64 touch-manipulation rounded-full text-4xl font-black tracking-widest text-white uppercase shadow-xl transition active:scale-95 disabled:opacity-30"
          style={{ backgroundColor: team?.color ?? "#888" }}
        >
          Buzz
        </button>
        <p className="h-8 text-center text-xl font-semibold">
          {buzzed
            ? buzzed.player.id === playerId
              ? "You were first!"
              : `${buzzed.player.name} was faster`
            : pressed
              ? "Buzzed!"
              : open
                ? "Buzzer is open!"
              : "Wait for the host…"}
        </p>
      </div>
    </div>
  );
}
