import type { GameView, MemorizeView } from "@quizzem/shared";
import { mediaUrl } from "@/core/api/media";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/ui/utils";
import { Countdown, type GameProps } from "@/features/games/common";

/** Memory stage ("Sätze merken"): content shown for a few seconds before the question. */

const memorizeOf = (view: GameView) => ("question" in view ? view.question?.memorize : undefined);

function Content({ m, big }: { m: MemorizeView; big?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      {m.text && <p className={cn("font-heading font-bold", big ? "text-5xl leading-tight" : "text-xl")}>{m.text}</p>}
      {m.media && <img src={mediaUrl(m.media)} alt="" className={cn("max-w-full rounded-lg object-contain shadow-lg", big ? "max-h-[55vh]" : "max-h-64")} />}
    </div>
  );
}

/** Screen and phones while memorizing: the content (if it is shown here) with a countdown, else where to look. */
export function MemorizeStage({ slot, ...props }: GameProps & { slot: "Screen" | "Player" }) {
  const m = memorizeOf(props.view);
  const big = slot === "Screen";
  if (!m) return <p className="m-auto text-xl opacity-70">Get ready…</p>;
  const here = !!(m.text || m.media);
  return (
    <div className={cn("flex w-full flex-1 flex-col items-center justify-center", big ? "gap-8" : "gap-4")}>
      <p className={cn("font-heading uppercase tracking-widest opacity-70", big ? "text-3xl" : "text-base")}>Remember this!</p>
      {here ? (
        <Content m={m} big={big} />
      ) : (
        <p className={cn("font-semibold", big ? "text-5xl" : "text-xl")}>{m.where === "phones" ? "📱 Look at your phone" : "👀 Watch the screen"}</p>
      )}
      <Countdown deadline={m.endsAt} serverNow={props.serverNow} big={big} />
    </div>
  );
}

/** After the reveal: what had to be remembered (screen and phones). */
export function MemorizeRecap({ view, big }: { view: GameProps["view"]; big?: boolean }) {
  const m = memorizeOf(view);
  if (view.phase !== "revealed" || !m || !(m.text || m.media)) return null;
  return (
    <div className={cn("mx-auto flex max-w-3xl flex-col items-center gap-2 rounded-lg border border-dashed p-3 opacity-80", big && "text-2xl")}>
      <span className="text-sm uppercase tracking-widest opacity-70">To remember was</span>
      <Content m={{ ...m, media: undefined }} />
      {m.media && <img src={mediaUrl(m.media)} alt="" className="max-h-32 rounded object-contain" />}
    </div>
  );
}

/** Host: the content all the time, plus skip / show again. */
export function MemorizeHost(props: GameProps) {
  const { view, game } = props;
  const m = memorizeOf(view);
  if (!m) return null;
  const memorizing = view.phase === "memorizing";
  return (
    <div className={cn("flex flex-col items-center gap-2 rounded-lg border p-3", memorizing && "border-2 border-amber-500")}>
      <p className="text-sm opacity-70">
        Memory stage · {m.seconds} s on {m.where === "phones" ? "the phones" : "the screen"}
        {memorizing ? " · showing now" : ""}
      </p>
      <Content m={m} />
      <div className="flex flex-wrap items-center gap-2">
        {memorizing && (
          <>
            <Countdown deadline={m.endsAt} serverNow={props.serverNow} />
            <Button size="sm" onClick={() => game("skipMemorize", {})}>
              Hide and ask now
            </Button>
          </>
        )}
        {(memorizing || view.phase === "asking") && (
          <Button size="sm" variant="outline" onClick={() => game("showMemorize", {})}>
            Show again
          </Button>
        )}
      </div>
    </div>
  );
}
