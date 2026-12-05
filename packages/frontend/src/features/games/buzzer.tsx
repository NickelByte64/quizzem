import type { BoardView, BuzzerView } from "@quizzem/shared";
import { useEffect, useState, type PointerEvent } from "react";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/ui/utils";
import { Countdown, type GameProps, HostRoundControls, Question, RoundInfo } from "@/features/games/common";
import { myTeam, playerName, teamById, useServerNow } from "@/features/games/helpers";
import { isPictureReveal, revealWorth } from "@/features/games/reveal-helpers";
import { onColor } from "@/core/ui/colors";

/** Buzzer games: the buzzer quiz and the category board (same buzzer fields). */
type BuzzView = BuzzerView | BoardView;

function buzzed(props: GameProps<BuzzView>) {
  const { state, view } = props;
  const id = view.buzzer.playerId;
  if (!id) return undefined;
  const player = state.players.find((p) => p.id === id);
  return { id, name: playerName(state, id), team: teamById(state, player?.teamId) };
}

/** Steal rule: after a wrong answer (or time's up), who got the point. Undefined otherwise. */
function stolenBy(props: GameProps<BuzzView>): string | undefined {
  const { state, view } = props;
  const who = buzzed(props);
  if (view.wrong !== "steal" || view.phase !== "revealed" || !who || view.results.length <= view.round) return undefined;
  const winner = view.results[view.round];
  if (winner === who.team?.id) return undefined;
  if (winner) return teamById(state, winner)?.name;
  const others = state.teams.filter((t) => t.id !== who.team?.id);
  return others.length > 1 ? "the other teams" : undefined;
}

/** Gradual reveal: "worth 3 points" while it runs (early points on). */
function Worth({ props, big }: { props: GameProps<BuzzView>; big?: boolean }) {
  const reveal = props.view.question?.reveal;
  const running = !!reveal && !reveal.done && reveal.earlyPoints > 1 && props.view.phase === "asking";
  const now = useServerNow(props.serverNow, running ? 250 : null);
  if (!reveal || !running) return null;
  const n = revealWorth(reveal, now);
  return (
    <p className={cn("font-semibold", big ? "text-3xl" : "text-lg")}>
      Worth {n} {n === 1 ? "point" : "points"}
    </p>
  );
}

/** Host buttons of a gradual reveal: show everything, next snippet. */
function RevealButtons(props: GameProps<BuzzView>) {
  const { view, game } = props;
  const reveal = view.question?.reveal;
  if (!reveal || reveal.done || view.phase !== "asking") return null;
  if (reveal.kind === "snippets") {
    const next = reveal.steps[reveal.snippet];
    return (
      <Button variant="outline" onClick={() => game("nextSnippet", {})}>
        {next !== undefined ? `▶ Snippet ${reveal.snippet + 1} (${next} s)` : `▶ Snippet ${reveal.snippet} again`}
      </Button>
    );
  }
  return isPictureReveal(reveal) ? (
    <Button variant="outline" onClick={() => game("revealAll", {})}>
      Show whole picture
    </Button>
  ) : null;
}

/** The buzzing player's answer time, while they answer. */
function AnswerCountdown({ props, big }: { props: GameProps<BuzzView>; big?: boolean }) {
  const { view } = props;
  if (view.buzzer.status !== "locked" || view.phase !== "asking") return null;
  return <Countdown deadline={view.buzzer.deadline} serverNow={props.serverNow} big={big} />;
}

export function BuzzerHost(props: GameProps<BuzzerView>) {
  const { view } = props;
  return (
    <div className="flex flex-col gap-3">
      <RoundInfo state={props.state} view={view} />
      <Question question={view.question} slot="Host" props={props} />
      {!view.question && view.rounds === null && <p className="text-center opacity-70">Ask your question out loud.</p>}
      <BuzzerHostControls {...props} />
    </div>
  );
}

/** Buzzer state, judge and reopen buttons. `pickMode`: the board, where picking a cell starts and ends rounds. */
export function BuzzerHostControls(props: GameProps<BuzzView> & { pickMode?: boolean }) {
  const { view, game } = props;
  const who = buzzed(props);
  return (
    <>
      <p className="text-center text-lg">
        Buzzer {view.buzzer.status}
        {who && view.buzzer.status === "locked" && (
          <>
            {" · "}
            <b style={{ color: who.team?.color }}>{who.name}</b> first
            {view.buzzer.leadMs !== undefined && `, ${view.buzzer.leadMs} ms ahead`}
          </>
        )}
        {view.lockedTeams.length > 0 && ` · locked out: ${view.lockedTeams.map((t) => teamById(props.state, t)?.name).join(", ")}`}
        {view.wrong === "steal" && " · wrong answer: point to the others"}
      </p>
      <div className="flex justify-center">
        <AnswerCountdown props={props} />
      </div>
      <div className="flex justify-center">
        <Worth props={props} />
      </div>
      {stolenBy(props) && <p className="text-center font-semibold">Point to {stolenBy(props)}!</p>}
      <HostRoundControls {...props} pickMode={props.pickMode}>
        <RevealButtons {...props} />
        {view.buzzer.status === "locked" && view.phase === "asking" && (
          <>
            <Button onClick={() => game("judge", { correct: true })}>✓ Correct</Button>
            <Button variant="destructive" onClick={() => game("judge", { correct: false })}>
              ✗ Wrong
            </Button>
          </>
        )}
        {view.phase === "asking" && view.buzzer.status !== "open" && (
          <Button variant="outline" onClick={() => game("openBuzzer", {})}>
            Reopen buzzer
          </Button>
        )}
        {view.buzzer.status === "open" && view.phase === "asking" && (
          <Button variant="outline" onClick={() => game("closeBuzzer", {})}>
            Close buzzer
          </Button>
        )}
      </HostRoundControls>
    </>
  );
}

export function BuzzerScreen(props: GameProps<BuzzerView>) {
  return (
    <div className="flex flex-col items-center gap-6">
      <RoundInfo state={props.state} view={props.view} />
      <BuzzerStage {...props} />
    </div>
  );
}

/** Question and who buzzed first, big. */
export function BuzzerStage(props: GameProps<BuzzView>) {
  const { view } = props;
  const who = buzzed(props);
  const stolen = stolenBy(props);
  return (
    <>
      <Question question={view.question} slot="Screen" props={props} />
      <Worth props={props} big />
      <div className="flex min-h-36 items-center gap-8">
        {stolen ? (
          <p className="animate-in zoom-in text-5xl font-black">Point to {stolen}!</p>
        ) : who && view.buzzer.status === "locked" ? (
          <>
            <div className="animate-in zoom-in rounded-2xl px-12 py-5 text-center text-white" style={onColor(who.team?.color)}>
              <p className="text-6xl font-black">{who.name}</p>
              <p className="text-xl">
                {who.team?.name}
                {view.buzzer.leadMs !== undefined && ` · ${view.buzzer.leadMs} ms ahead`}
              </p>
            </div>
            <AnswerCountdown props={props} big />
          </>
        ) : (
          view.buzzer.status === "open" && view.phase === "asking" && <p className="animate-pulse text-4xl font-bold tracking-widest uppercase">Buzzer open</p>
        )}
      </div>
    </>
  );
}

export function BuzzerPlayer(props: GameProps<BuzzView>) {
  const { view, state, me } = props;
  const team = myTeam(state, me);
  const who = buzzed(props);
  // A round decided by hand (round winner buttons) can leave the buzzer open: only "asking" counts.
  const open = view.buzzer.status === "open" && view.phase === "asking";
  const lockedOut = !!team && view.lockedTeams.includes(team.id);
  // Pressed while open; the server decides ~250 ms later. Reset whenever the buzzer reopens.
  const [pressed, setPressed] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setPressed(false);
  }

  // The server decides ~250 ms after the first buzz. Still open without a winner well after that:
  // the buzz got lost (connection dropped), so the button comes back.
  useEffect(() => {
    if (!pressed || !open) return;
    const timer = window.setTimeout(() => setPressed(false), 2500);
    return () => clearTimeout(timer);
  }, [pressed, open]);

  function buzz(e: PointerEvent) {
    if (pressed) return;
    if (!props.game("buzz", { pressedAt: props.serverTime(e.timeStamp) })) return;
    setPressed(true);
    navigator.vibrate?.(80);
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6">
      <Question question={view.question} slot="Player" props={props} />
      <button
        type="button"
        disabled={!open || lockedOut || pressed}
        onPointerDown={buzz}
        className="size-64 touch-manipulation rounded-full text-4xl font-black tracking-widest text-white uppercase shadow-xl transition active:scale-95 disabled:opacity-30"
        style={onColor(team?.color ?? "#888")}
      >
        Buzz
      </button>
      {who?.id === me.playerId && <AnswerCountdown props={props} />}
      <Worth props={props} />
      <p className="h-8 text-center text-xl font-semibold">
        {who && view.buzzer.status === "locked"
          ? who.id === me.playerId
            ? "You were first! Answer now."
            : `${who.name} was faster`
          : lockedOut
            ? "Your team is locked out this round"
            : pressed
              ? "Buzzed!"
              : open
                ? "Buzzer is open!"
                : "Wait for the host…"}
      </p>
    </div>
  );
}
