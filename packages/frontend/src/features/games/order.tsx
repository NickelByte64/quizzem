import type { AnswerView, OrderView } from "@quizzem/shared";
import { useState } from "react";
import { Button } from "@/core/ui/button";
import { ItemButtons } from "@/core/ui/fields";
import { move } from "@/core/ui/list-ops";
import { cn } from "@/core/ui/utils";
import { ArrangeHost, ArrangeScreen, Countdown, type GameProps, Question } from "@/features/games/common";
import { myTeam, roundResultText, useAnswersOpen } from "@/features/games/helpers";
import { ItemCard } from "@/features/games/item-card";
import { onColor } from "@/core/ui/colors";

/** Order game ("Wann war das?"): put the shuffled items in the right order. */

const formatOrder = (view: OrderView) => (a: AnswerView) => `${a.score ?? 0} of ${view.items?.length ?? 0} in the right place`;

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
      {view.items?.map((item, i) => (
        <ItemCard key={i} item={item} big={big} />
      ))}
    </div>
  );
}

export function OrderHost(props: GameProps<OrderView>) {
  const { view } = props;
  return (
    <ArrangeHost
      props={props}
      question={view.question && { ...view.question, answer: undefined }}
      solutionLabel={`Right order${view.partial ? " · every team scores a point per item in the right place" : ""}`}
      solution={<Solution view={view} />}
      format={formatOrder(view)}
    />
  );
}

export function OrderScreen(props: GameProps<OrderView>) {
  const { view } = props;
  return <ArrangeScreen props={props} board={<ItemsList view={view} big />} solution={<Solution view={view} big />} format={formatOrder(view)} />;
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
  const open = useAnswersOpen(view, props.serverNow);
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
            {roundResultText(props)}
          </p>
        </>
      ) : (
        <>
          <ol className="flex w-full max-w-xl flex-col gap-2">
            {(mine ?? order).map((shown, place) => (
              <li key={shown} className="flex items-center gap-2">
                <span className="w-6 text-right font-bold opacity-60">{place + 1}.</span>
                <ItemCard item={view.items![shown]} />
                {open && !mine && <ItemButtons large index={place} count={count} onMove={(to) => setOrder(move(order, place, to))} />}
              </li>
            ))}
          </ol>
          {open && !mine && (
            <Button
              size="lg"
              style={onColor(team?.color)}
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
