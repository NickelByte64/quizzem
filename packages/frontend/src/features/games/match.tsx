import type { AnswerView, MatchView } from "@quizzem/shared";
import { useState } from "react";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/ui/utils";
import { AnswerList, Countdown, type GameProps, HostRoundControls, Question, RoundInfo } from "@/features/games/common";
import { myTeam } from "@/features/games/helpers";
import { ItemCard } from "@/features/games/item-card";

/** Matching game ("Zuordnen"): pair each left item with a right item. */

/** Colors that tell the pairs apart on the phone. */
const PAIR_COLORS = ["#2563eb", "#16a34a", "#ca8a04", "#9333ea", "#ea580c", "#0891b2", "#db2777", "#4b5563"];

const formatMatch = (view: MatchView) => (a: AnswerView) => `${a.score ?? 0} of ${view.left?.length ?? 0} pairs right`;

/** The right pairs, row by row (screen: one after another). */
function Solution({ view, big }: { view: MatchView; big?: boolean }) {
  if (!view.solution || !view.left || !view.right) return null;
  return (
    <div className={cn("flex w-full flex-col gap-2", big ? "max-w-4xl" : "max-w-xl")}>
      {view.left.map((left, i) => (
        <div
          key={i}
          className="flex items-center gap-3 animate-in fade-in slide-in-from-left-8 fill-mode-backwards"
          style={{ animationDelay: big ? `${i * 500}ms` : undefined, animationDuration: "500ms" }}
        >
          <ItemCard item={left} big={big} className="border-green-600" />
          <span className={cn("font-bold text-green-600", big ? "text-4xl" : "text-xl")}>↔</span>
          <ItemCard item={view.right![view.solution![i]]} big={big} className="border-green-600" />
        </div>
      ))}
    </div>
  );
}

/** Both columns side by side (screen while answering). */
function Columns({ view, big }: { view: MatchView; big?: boolean }) {
  return (
    <div className={cn("grid w-full grid-cols-2 gap-x-8 gap-y-2", big ? "max-w-4xl" : "max-w-xl")}>
      <div className="flex flex-col gap-2">
        {view.left?.map((item, i) => <ItemCard key={i} item={item} big={big} />)}
      </div>
      <div className="flex flex-col gap-2">
        {view.right?.map((item, i) => <ItemCard key={i} item={item} big={big} />)}
      </div>
    </div>
  );
}

export function MatchHost(props: GameProps<MatchView>) {
  const { view, state } = props;
  return (
    <div className="flex flex-col items-center gap-3">
      <RoundInfo state={state} view={view} />
      <Question question={view.question} slot="Host" props={props} />
      <p className="text-sm opacity-70">Right pairs{view.partial ? " · every team scores a point per correct pair" : ""}:</p>
      <Solution view={view} />
      <p className="text-center">
        {view.answeredCount} of {state.players.length} answered ·{" "}
        <Countdown deadline={view.phase === "asking" ? view.deadline : undefined} serverNow={props.serverNow} />
      </p>
      <div className="w-full">
        <HostRoundControls {...props} />
      </div>
      <AnswerList state={state} answers={view.answers} format={formatMatch(view)} />
    </div>
  );
}

export function MatchScreen(props: GameProps<MatchView>) {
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
          <Columns view={view} big />
        </>
      )}
      {view.phase === "revealed" && (
        <>
          <Solution view={view} big />
          <AnswerList state={state} answers={view.answers} format={formatMatch(view)} big />
        </>
      )}
    </div>
  );
}

/** Tap a left item, then a right item, to pair them. Tap a paired item again to undo. */
export function MatchPlayer(props: GameProps<MatchView>) {
  const { view, state, me, game } = props;
  const team = myTeam(state, me);
  const count = view.left?.length ?? 0;
  // pairs[i] = shown right index for left i, or -1.
  const [pairs, setPairs] = useState<number[]>(() => Array(count).fill(-1));
  const [picked, setPicked] = useState<number>();
  const [key, setKey] = useState(`${view.round}:${count}`);
  if (key !== `${view.round}:${count}`) {
    setKey(`${view.round}:${count}`);
    setPairs(Array(count).fill(-1));
    setPicked(undefined);
  }
  const open = view.phase === "asking" && (!view.deadline || props.serverNow() < view.deadline);
  const mine = Array.isArray(view.myAnswer) ? view.myAnswer : undefined;
  const shown = mine ?? pairs;
  const editable = open && !mine;

  if (view.phase === "ready" || !view.left || !view.right) return <p className="m-auto text-xl opacity-70">Get ready…</p>;

  function tapLeft(i: number) {
    if (!editable) return;
    if (pairs[i] >= 0) {
      setPairs(pairs.map((r, j) => (j === i ? -1 : r)));
      setPicked(undefined);
    } else setPicked(picked === i ? undefined : i);
  }

  function tapRight(r: number) {
    if (!editable) return;
    const owner = pairs.indexOf(r);
    if (picked === undefined) {
      // Undo the pair of a tapped right item.
      if (owner >= 0) setPairs(pairs.map((v, j) => (j === owner ? -1 : v)));
      return;
    }
    setPairs(pairs.map((v, j) => (j === picked ? r : j === owner ? -1 : v)));
    setPicked(undefined);
  }

  const colorOfLeft = (i: number) => (shown[i] >= 0 ? PAIR_COLORS[i % PAIR_COLORS.length] : undefined);
  const colorOfRight = (r: number) => {
    const i = shown.indexOf(r);
    return i >= 0 ? PAIR_COLORS[i % PAIR_COLORS.length] : undefined;
  };
  const mineScore = view.answers?.find((a) => a.playerId === me.playerId)?.score;

  if (view.phase === "revealed") {
    return (
      <div className="flex w-full flex-1 flex-col items-center gap-4">
        <Question question={view.question} slot="Player" props={props} />
        <Solution view={view} />
        <p className="text-lg font-semibold">
          {mineScore !== undefined ? `You had ${mineScore} of ${count} right. ` : ""}
          {resultText(props)}
        </p>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-1 flex-col items-center gap-4">
      <Question question={view.question} slot="Player" props={props} />
      {view.phase === "asking" && <Countdown deadline={view.deadline} serverNow={props.serverNow} />}
      <div className="grid w-full max-w-xl grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          {view.left.map((item, i) => (
            <button
              key={i}
              type="button"
              onClick={() => tapLeft(i)}
              className={cn("flex text-left", picked === i && "rounded-lg ring-4 ring-foreground")}
            >
              <ItemCard item={item} style={colorOfLeft(i) ? { backgroundColor: colorOfLeft(i), borderColor: colorOfLeft(i), color: "white" } : undefined} />
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          {view.right.map((item, r) => (
            <button key={r} type="button" onClick={() => tapRight(r)} className="flex text-left">
              <ItemCard item={item} style={colorOfRight(r) ? { backgroundColor: colorOfRight(r), borderColor: colorOfRight(r), color: "white" } : undefined} />
            </button>
          ))}
        </div>
      </div>
      {editable && (
        <Button
          size="lg"
          disabled={pairs.some((r) => r < 0)}
          style={{ backgroundColor: team?.color }}
          onClick={() => {
            navigator.vibrate?.(40);
            game("answer", { value: pairs, pressedAt: props.serverTime() });
          }}
        >
          Lock in
        </Button>
      )}
      <p className="text-center text-lg font-semibold">
        {mine
          ? "Answer locked in."
          : !open
            ? "Answers are closed."
            : picked !== undefined
              ? "Now tap its partner on the right."
              : pairs.some((r) => r < 0)
                ? "Tap an item on the left, then its partner."
                : "All paired. Lock in!"}
      </p>
    </div>
  );
}

function resultText({ view, state, me }: GameProps<MatchView>): string {
  const winner = state.teams.find((t) => t.id === view.results[view.round]);
  if (!winner) return "Nobody wins this round.";
  return winner.id === myTeam(state, me)?.id ? "Your team wins this round!" : `${winner.name} wins this round.`;
}
