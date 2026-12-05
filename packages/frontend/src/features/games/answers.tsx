import type { AnswerView, ChoiceView, EstimateView, TextView } from "@quizzem/shared";
import { useState } from "react";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/ui/utils";
import { AnswerList, Countdown, type GameProps, HostRoundControls, Question, RoundInfo } from "@/features/games/common";
import { myTeam } from "@/features/games/helpers";

type AnswersView = ChoiceView | EstimateView | TextView;

/** How an answer reads in lists: the option text for choice, number + unit for estimate. */
function format(view: AnswersView) {
  return (a: AnswerView) => {
    if (view.type === "choice") return view.options?.[a.value as number] ?? String(a.value);
    if (view.type === "estimate") {
      const unit = view.unit ? ` ${view.unit}` : "";
      return `${a.value}${unit}${a.diff !== undefined ? `  (off by ${round(a.diff)})` : ""}`;
    }
    return String(a.value);
  };
}

const round = (n: number) => Math.round(n * 100) / 100;

export function AnswersHost(props: GameProps<AnswersView>) {
  const { view, state, game } = props;
  const judging = view.type === "text" && view.phase !== "ready" && view.phase !== "revealed";
  return (
    <div className="flex flex-col gap-3">
      <RoundInfo state={state} view={view} />
      <Question question={view.question} slot="Host" props={props} />
      {view.type === "choice" && view.options && <Options view={view} />}
      <p className="text-center">
        {view.answeredCount} of {state.players.length} answered · <Countdown deadline={view.phase === "asking" ? view.deadline : undefined} serverNow={props.serverNow} />
      </p>
      <HostRoundControls {...props} revealLabel={view.type === "text" ? "Reveal (after judging)" : "Reveal"}>
        {view.type === "text" && view.phase === "asking" && (
          <Button variant="outline" onClick={() => game("close", {})}>
            Close answers
          </Button>
        )}
      </HostRoundControls>
      <AnswerList
        state={state}
        answers={view.answers}
        format={format(view)}
        onJudge={judging ? (playerId, correct) => game("judge", { playerId, correct }) : undefined}
      />
    </div>
  );
}

export function AnswersScreen(props: GameProps<AnswersView>) {
  const { view, state } = props;
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <RoundInfo state={state} view={view} />
      <Question question={view.question} slot="Screen" props={props} />
      {view.type === "choice" && view.options && <Options view={view} big />}
      {view.phase === "asking" && (
        <div className="flex items-center gap-6 text-2xl">
          <Countdown deadline={view.deadline} serverNow={props.serverNow} big />
          <span>
            {view.answeredCount} of {state.players.length} answered
          </span>
        </div>
      )}
      {view.phase === "revealed" && <AnswerList state={state} answers={view.answers} format={format(view)} big />}
    </div>
  );
}

function Options({ view, big, onPick, mine }: { view: ChoiceView; big?: boolean; onPick?: (i: number) => void; mine?: number }) {
  return (
    <div className={cn("grid w-full gap-2", big ? "max-w-4xl grid-cols-2 text-3xl" : "grid-cols-1 sm:grid-cols-2")}>
      {view.options?.map((option, i) => (
        <button
          key={i}
          type="button"
          disabled={!onPick}
          onClick={() => onPick?.(i)}
          className={cn(
            "rounded-lg border-2 px-4 py-3 text-left font-semibold",
            view.correct === i && "border-green-600 bg-green-600 text-white",
            mine === i && view.correct === undefined && "border-primary bg-primary text-primary-foreground",
            mine === i && view.correct !== undefined && view.correct !== i && "border-destructive",
            onPick && "active:scale-95",
          )}
        >
          {String.fromCharCode(65 + i)}. {option}
        </button>
      ))}
    </div>
  );
}

export function AnswersPlayer(props: GameProps<AnswersView>) {
  const { view, state, me, game } = props;
  const [input, setInput] = useState("");
  const team = myTeam(state, me);
  const open = view.phase === "asking" && (!view.deadline || props.serverNow() < view.deadline);
  const answered = view.myAnswer !== undefined;

  function submit(value: string | number) {
    navigator.vibrate?.(40);
    game("answer", { value, pressedAt: props.serverTime() });
  }

  if (view.phase === "ready") return <p className="m-auto text-xl opacity-70">Get ready…</p>;

  return (
    <div className="flex flex-1 flex-col items-center gap-5">
      <Question question={view.question} slot="Player" props={props} />
      {view.phase === "asking" && <Countdown deadline={view.deadline} serverNow={props.serverNow} />}

      {view.type === "choice" ? (
        <Options view={view} onPick={open && !answered ? submit : undefined} mine={view.myAnswer as number | undefined} />
      ) : answered ? (
        <p className="text-xl">
          Your answer: <b>{String(view.myAnswer)}</b>
          {view.type === "estimate" && view.unit ? ` ${view.unit}` : ""}
        </p>
      ) : (
        open && (
          <form
            className="flex w-full max-w-sm gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (input.trim()) submit(input.trim());
            }}
          >
            <input
              className="h-12 flex-1 rounded border border-input bg-background px-3 text-lg"
              inputMode={view.type === "estimate" ? "decimal" : "text"}
              placeholder={view.type === "estimate" ? `Your guess${view.unit ? ` (${view.unit})` : ""}` : "Your answer"}
              maxLength={200}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <Button type="submit" size="lg" style={{ backgroundColor: team?.color }}>
              Send
            </Button>
          </form>
        )
      )}

      <p className="text-lg font-semibold">
        {view.phase === "revealed"
          ? resultText(props)
          : answered
            ? "Answer locked in."
            : open
              ? ""
              : "Answers are closed."}
      </p>
      {view.phase === "revealed" && view.type !== "choice" && <AnswerList state={state} answers={view.answers} format={format(view)} />}
    </div>
  );
}

function resultText({ view, state, me }: GameProps<AnswersView>): string {
  const winner = state.teams.find((t) => t.id === view.results[view.round]);
  const mine = myTeam(state, me);
  if (!winner) return "Nobody wins this round.";
  return winner.id === mine?.id ? "Your team wins this round!" : `${winner.name} wins this round.`;
}
