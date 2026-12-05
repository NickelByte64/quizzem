import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState, type JSX } from "react";
import { ConnectionBadge, FinalScores, GameHeader, MatchBanner, Scoreboard } from "@/features/games/show-parts";
import { CurrentGame } from "@/features/games/CurrentGame";
import { gameProps } from "@/features/games/game-props";
import { useShow } from "@/core/live/show-client";
import { hostPin, setHostPin } from "@/core/api/host-pin";
import { PinForm } from "@/core/ui/pin-form";
import { useScreenSounds } from "@/features/games/use-screen-sounds";
import { useWakeLock } from "@/core/ui/wake-lock";
import { SoundButton } from "@/core/ui/effects";
import { FullscreenButton } from "@/core/ui/fullscreen-button";
import { mediaUrl } from "@/core/api/media";

/** Where phones join. On localhost, swap in this PC's LAN address (from the backend). */
function joinUrl(lanIp: string | undefined): string {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const host = local && lanIp ? `${lanIp}${location.port ? `:${location.port}` : ""}` : location.host;
  return `${location.protocol}//${host}/play`;
}

function useLanIp(): string | undefined {
  const [ip, setIp] = useState<string>();
  useEffect(() => {
    fetch("/api/info")
      .then((res) => res.json() as Promise<{ lanIps: string[] }>)
      .then((info) => setIp(info.lanIps[0]))
      .catch(() => undefined);
  }, []);
  return ip;
}

/** Loaded once per page: the browser keeps them (media are cached for a year), so a new question's picture appears at once. */
const preloaded = new Map<string, HTMLImageElement>();

/** Fetches the coming pictures in the background, a few at a time so the current one isn't held up. */
function usePreload(ids: string[] | undefined): void {
  const key = ids?.join(",") ?? "";
  useEffect(() => {
    const queue = key ? key.split(",").filter((id) => !preloaded.has(id)) : [];
    let cancelled = false;
    const next = () => {
      const id = queue.shift();
      if (!id || cancelled) return;
      const img = new Image();
      img.decoding = "async";
      img.onload = img.onerror = next;
      img.src = mediaUrl({ id, kind: "image" });
      preloaded.set(id, img);
    };
    for (let i = 0; i < 3; i++) next();
    return () => {
      cancelled = true;
    };
  }, [key]);
}

export function ScreenView(): JSX.Element {
  // The PIN is only needed on another device than the host's computer (a TV browser); entered once, then saved.
  const show = useShow(() => ({ role: "screen", pin: hostPin() }));
  const { state, status } = show;
  const [askPin, setAskPin] = useState(false);
  if (!state && !askPin && show.error && /PIN/.test(show.error)) setAskPin(true);
  useWakeLock();
  useScreenSounds(state, show.client);
  usePreload(state?.preload);
  const props = gameProps(show);
  const url = joinUrl(useLanIp());
  // Before anything is won, joining is what matters: a big QR code. Later it shrinks for latecomers.
  const joining = !!state && state.games.every((g) => !g.winnerTeamId);

  return (
    <main className="dark flex min-h-dvh flex-col items-center gap-8 bg-background p-8 text-foreground">
      <ConnectionBadge status={status} />
      <SoundButton />
      <FullscreenButton />
      {!state && askPin && (
        <div className="m-auto flex flex-col items-center gap-3">
          <p className="max-w-sm text-center opacity-80">This screen is not on the host's computer: enter the host PIN once.</p>
          <PinForm
            message={show.error}
            onSubmit={(pin) => {
              setHostPin(pin);
              show.client.hello();
            }}
          />
        </div>
      )}
      {state && (
        <>
          <div className="flex w-full items-start justify-between gap-6">
            <h1 className="font-heading text-4xl font-bold">{state.title}</h1>
            <Scoreboard state={state} big />
          </div>
          {state.ended ? (
            <div className="flex flex-1 items-center">
              <FinalScores state={state} big />
            </div>
          ) : (
            <>
              <GameHeader state={state} className="[&_h2]:text-6xl" big />
              <div className="flex w-full flex-1 flex-col items-center">{props && <CurrentGame slot="Screen" {...props} />}</div>
              {(state.match.decided || state.match.tie) && <MatchBanner state={state} big />}
            </>
          )}

          <div className="mt-auto flex w-full items-end justify-between">
            <div className="flex gap-8">
              {state.teams.map((team) => (
                <ul key={team.id} className="text-xl">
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
                <QRCodeSVG value={url} size={joining ? 256 : 160} />
              </div>
              <span className={joining ? "text-xl" : "text-base opacity-80"}>{url}</span>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
