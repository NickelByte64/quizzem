import type { PhysicalView } from "@quizzem/shared";
import { Button } from "@/core/ui/button";
import { type GameProps, HostRoundControls, RoundInfo } from "@/features/games/common";
import { useServerNow } from "@/features/games/helpers";

/** Elapsed (stopwatch) or remaining (countdown) time in ms. */
function timerMs(view: PhysicalView, now: number): number {
  const { timer } = view;
  const elapsed = timer.elapsedMs + (timer.running && timer.startedAt ? now - timer.startedAt : 0);
  return timer.mode === "countdown" ? Math.max(0, timer.seconds * 1000 - elapsed) : elapsed;
}

function Clock({ view, serverNow, big }: { view: PhysicalView; serverNow: () => number; big?: boolean }) {
  const now = useServerNow(serverNow, view.timer.mode === "none" ? null : 100);
  if (view.timer.mode === "none") return null;
  const ms = timerMs(view, now);
  const m = Math.floor(ms / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const tenths = Math.floor((ms % 1000) / 100);
  return (
    <span className={big ? "font-heading text-8xl font-bold tabular-nums" : "text-3xl font-bold tabular-nums"}>
      {m}:{String(s).padStart(2, "0")}.{tenths}
    </span>
  );
}

export function PhysicalHost(props: GameProps<PhysicalView>) {
  const { view, game } = props;
  return (
    <div className="flex flex-col gap-3">
      <RoundInfo state={props.state} view={view} />
      {view.instructions && <p className="text-center">{view.instructions}</p>}
      {view.timer.mode !== "none" && (
        <div className="flex items-center justify-center gap-3">
          <Clock view={view} serverNow={props.serverNow} />
          {view.timer.running ? (
            <Button onClick={() => game("timerStop", {})}>Stop</Button>
          ) : (
            <Button onClick={() => game("timerStart", {})}>Start timer</Button>
          )}
          <Button variant="outline" onClick={() => game("timerReset", {})}>
            Reset
          </Button>
        </div>
      )}
      <HostRoundControls {...props} />
    </div>
  );
}

export function PhysicalScreen(props: GameProps<PhysicalView>) {
  const { view } = props;
  return (
    <div className="flex flex-col items-center gap-6">
      <RoundInfo state={props.state} view={view} />
      {view.instructions && <p className="max-w-3xl text-center text-2xl">{view.instructions}</p>}
      <Clock view={view} serverNow={props.serverNow} big />
    </div>
  );
}

export function PhysicalPlayer(props: GameProps<PhysicalView>) {
  const { view } = props;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      {view.instructions && <p className="text-lg">{view.instructions}</p>}
      <Clock view={view} serverNow={props.serverNow} />
      <p className="opacity-70">Look up – this one is played in the room!</p>
    </div>
  );
}
