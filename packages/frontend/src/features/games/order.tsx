import type { AnswerView, Item, OrderView } from "@quizzem/shared";
import { useState } from "react";
import { mediaUrl } from "@/core/api/media";
import { Button } from "@/core/ui/button";
import { ItemButtons } from "@/core/ui/fields";
import { move } from "@/core/ui/list-ops";
import { cn } from "@/core/ui/utils";
import { AnswerList, Countdown, type GameProps, HostRoundControls, Question, RoundInfo } from "@/features/games/common";
import { myTeam } from "@/features/games/helpers";

/** Order game ("Wann war das?"): put the shuffled items in the right order. */

const formatOrder = (view: OrderView) => (a: AnswerView) => `${a.score ?? 0} of ${view.items?.length ?? 0} in the right place`;

/** One item: picture and/or text, plus its value once revealed. */
function ItemCard({ item, value, big, className }: { item?: Item; value?: string; big?: boolean; className?: string }) {
  if (!item) return null;
  return (
    <div className={cn("flex flex-1 items-center gap-3 rounded-lg border-2 px-3 py-2", big ? "text-3xl" : "text-lg", className)}>
      {item.media?.kind === "image" && <img src={mediaUrl(item.media)} alt="" className={cn("rounded object-contain", big ? "h-20" : "h-12")} />}
      <span className="flex-1 font-semibold">{item.text}</span>
      {value && <span className="rounded bg-green-600 px-2 font-bold text-white tabular-nums">{value}</span>}
    </div>
  );
}

/** The right order, one item after another (screen: they slide in one by one). */
function Solution({ view, big }: { view: OrderView; big?: boolean }) {
  if (!view.solution || !view.items) return null;
  return (
    <ol className={cn("flex w-full flex-col gap-2", big ? "max-w-3xl" : "max-w-xl")}>
      {view.solution.map((shown, place) => (
        <li
          key={place}
          className="flex items-center gap-3 animate-in fade-in slide-in-from-left-8 fill-mode-backwards"
          style={{ animationDelay: big ? `${place * 600}ms` : undefined, animationDuration: "500ms" }}
        >
          <span className={cn("w-8 text-right font-bold opacity-60", big && "text-3xl")}>{place + 1}.</span>
          <ItemCard item={view.items![shown]} value={view.values?.[shown]} big={big} className="border-green-600" />
        </li>
      ))}
    </ol>
  );
}

function ItemsList({ view, big }: { view: OrderView; big?: boolean }) {
  return (
    <div className={cn("flex w-full flex-col gap-2", big ? "max-w-3xl" : "max-w-xl")}>
      {view.items?.map((item, i) => <ItemCard key={i} item={item} big={big} />)}
    </div>
  );
}

export function OrderHost(props: GameProps<OrderView>) {
  const { view, state } = props;
  return (
    <div className="flex flex-col items-center gap-3">
      <RoundInfo state={state} view={view} />
      <Question question={view.question && { ...view.question, answer: undefined }} slot="Host" props={props} />
      <p className="text-sm opacity-70">Right order{view.partial ? " · every team scores a point per item in the right place" : ""}:</p>
      <Solution view={view} />
      <p className="text-center">
        {view.answeredCount} of {state.players.length} answered ·{" "}
        <Countdown deadline={view.phase === "asking" ? view.deadline : undefined} serverNow={props.serverNow} />
      </p>
      <div className="w-full">
        <HostRoundControls {...props} />
      </div>
      <AnswerList state={state} answers={view.answers} format={formatOrder(view)} />
    </div>
  );
}

export function OrderScreen(props: GameProps<OrderView>) {
  const { view, state } = props;
  if (view.phase === "ready") return <RoundInfo state={state} view={view} />;
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <RoundInfo state={state} view={view} />
      <Question question={view.question} slot="Screen" props={props} />
      {view.phase === "asking" && (
        <>
          <div className="flex items-center gap-6 text-2xl">
            <Countdown deadline={view.deadline} serverNow={props.serverNow} big />
            <span>
              {view.answeredCount} of {state.players.length} answered
            </span>
          </div>
          <ItemsList view={view} big />
        </>
      )}
      {view.phase === "revealed" && (
        <>
          <Solution view={view} big />
          <AnswerList state={state} answers={view.answers} format={formatOrder(view)} big />
        </>
      )}
    </div>
  );
}

export function OrderPlayer(props: GameProps<OrderView>) {
  const { view, state, me, game } = props;
  const team = myTeam(state, me);
  const count = view.items?.length ?? 0;
  const [order, setOrder] = useState<number[]>(() => Array.from({ length: count }, (_, i) => i));
  // A new round (or new items): start from the shown order again.
  const [key, setKey] = useState(`${view.round}:${count}`);
  if (key !== `${view.round}:${count}`) {
    setKey(`${view.round}:${count}`);
    setOrder(Array.from({ length: count }, (_, i) => i));
  }
  const open = view.phase === "asking" && (!view.deadline || props.serverNow() < view.deadline);
  const mine = Array.isArray(view.myAnswer) ? view.myAnswer : undefined;

  if (view.phase === "ready" || !view.items) return <p className="m-auto text-xl opacity-70">Get ready…</p>;

  const mineScore = view.answers?.find((a) => a.playerId === me.playerId)?.score;

  return (
    <div className="flex w-full flex-1 flex-col items-center gap-4">
      <Question question={view.question} slot="Player" props={props} />
      {view.phase === "asking" && <Countdown deadline={view.deadline} serverNow={props.serverNow} />}
      {view.phase === "revealed" ? (
        <>
          <Solution view={view} />
          <p className="text-lg font-semibold">
            {mineScore !== undefined ? `You had ${mineScore} of ${count} in the right place. ` : ""}
            {resultText(props)}
          </p>
        </>
      ) : (
        <>
          <ol className="flex w-full max-w-xl flex-col gap-2">
            {(mine ?? order).map((shown, place) => (
              <li key={shown} className="flex items-center gap-2">
                <span className="w-6 text-right font-bold opacity-60">{place + 1}.</span>
                <ItemCard item={view.items![shown]} />
                {open && !mine && <ItemButtons index={place} count={count} onMove={(to) => setOrder(move(order, place, to))} />}
              </li>
            ))}
          </ol>
          {open && !mine && (
            <Button
              size="lg"
              style={{ backgroundColor: team?.color }}
              onClick={() => {
                navigator.vibrate?.(40);
                game("answer", { value: order, pressedAt: props.serverTime() });
              }}
            >
              Lock in
            </Button>
          )}
          <p className="text-lg font-semibold">{mine ? "Answer locked in." : open ? "Put them in order, then lock in." : "Answers are closed."}</p>
        </>
      )}
    </div>
  );
}

function resultText({ view, state, me }: GameProps<OrderView>): string {
  const winner = state.teams.find((t) => t.id === view.results[view.round]);
  if (!winner) return "Nobody wins this round.";
  return winner.id === myTeam(state, me)?.id ? "Your team wins this round!" : `${winner.name} wins this round.`;
}
