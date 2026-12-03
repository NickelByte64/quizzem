import { QRCodeSVG } from "qrcode.react";
import type { JSX } from "react";
import { ConnectionBadge, GameHeader, Scoreboard } from "@/components/show-parts";
import { buzzedPlayer } from "@/lib/show-helpers";
import { useShow } from "@/lib/show-client";

/** Where phones join. On localhost, swap in the LAN address Vite found. */
function joinUrl(): string {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const host = local && __LAN_IP__ ? `${__LAN_IP__}${location.port ? `:${location.port}` : ""}` : location.host;
  return `${location.protocol}//${host}/play`;
}

export function ScreenView(): JSX.Element {
  const { state, status } = useShow(() => ({ role: "screen" }));
  const buzzed = state && buzzedPlayer(state);
  const url = joinUrl();

  return (
    <main className="dark flex min-h-dvh flex-col items-center gap-10 bg-background p-10 text-foreground">
      <ConnectionBadge status={status} />
      {state && (
        <>
          <h1 className="font-heading text-5xl font-bold">{state.title}</h1>
          <GameHeader state={state} className="[&_h2]:text-6xl" />
          <Scoreboard state={state} big />

          <div className="flex h-40 items-center">
            {buzzed ? (
              <div
                className="animate-in zoom-in rounded-2xl px-12 py-6 text-center text-white"
                style={{ backgroundColor: buzzed.team.color }}
              >
                <p className="text-6xl font-black">{buzzed.player.name}</p>
                <p className="text-xl">
                  {buzzed.team.name}
                  {state.buzzer.leadMs !== undefined && ` · ${state.buzzer.leadMs} ms ahead`}
                </p>
              </div>
            ) : (
              state.buzzer.status === "open" && (
                <p className="animate-pulse text-4xl font-bold tracking-widest uppercase">Buzzer open</p>
              )
            )}
          </div>

          <div className="mt-auto flex w-full items-end justify-between">
            <div className="flex gap-8">
              {state.teams.map((team) => (
                <ul key={team.id} className="text-sm">
                  <li className="font-semibold" style={{ color: team.color }}>
                    {team.name}
                  </li>
                  {state.players
                    .filter((p) => p.teamId === team.id)
                    .map((p) => (
                      <li key={p.id} className={p.connected ? "" : "opacity-40"}>
                        {p.name}
                      </li>
                    ))}
                </ul>
              ))}
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="bg-white p-2">
                <QRCodeSVG value={url} size={128} />
              </div>
              <span className="text-xs opacity-70">{url}</span>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
