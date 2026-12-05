import type { AnswerView, GameCommands, GameView, MatchView, Me, OrderView, QuestionView, ShowState } from "@quizzem/shared";
import type { ReactNode } from "react";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/ui/utils";
import { teamById, useServerNow } from "@/features/games/helpers";
import type { MediaAction } from "@/features/games/helpers";
import { QuestionMedia } from "@/features/games/media";
import { RevealPicture, ReverseAudio } from "@/features/games/reveal";
import { isPictureReveal } from "@/features/games/reveal-helpers";
import { onColor } from "@/core/ui/colors";
import { answerTotal } from "@/features/games/show-helpers";

/** What every game component gets. */
export interface GameProps<V extends GameView = GameView> {
  state: ShowState;
  view: V;
  me: Me;
  /** Sends a command for the current game. */
  /** False if not sent (offline; the user is told). */
  game: <K extends keyof GameCommands>(command: K, data: GameCommands[K]) => boolean;
  /** Now on the server clock (falls back to the local clock before the first sync). */
  serverNow: () => number;
  /** Server time of an event timestamp (e.g. a touch), for fair press times; undefined before sync. */
  serverTime: (perfTimestamp?: number) => number | undefined;
  /** Host: play/pause the question's audio/video on the screen. */
  media: (action: MediaAction) => void;
}

export function Countdown({ deadline, serverNow, big }: { deadline?: number; serverNow: () => number; big?: boolean }) {
  const now = useServerNow(serverNow, deadline ? 200 : null);
  if (!deadline) return null;
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  return (
    <span className={cn("font-bold tabular-nums", big ? "text-6xl" : "text-2xl", left <= 5 && "text-destructive")}>{left > 0 ? `${left}s` : "Time's up"}</span>
  );
}

/** True when points differ from round wins (a round scored for several teams): then show the points. */
function ownPoints(view: GameView): boolean {
  const wins: Record<string, number> = {};
  for (const id of view.results) if (id) wins[id] = (wins[id] ?? 0) + 1;
  return Object.entries(view.points ?? {}).some(([id, n]) => n !== (wins[id] ?? 0));
}

/** "Round 2 of 3" plus one chip per finished round in the winner's color (and points when they differ). */
export function RoundInfo({ state, view }: { state: ShowState; view: GameView }) {
  const leader = teamById(state, view.gameLeaderTeamId);
  const rule = view.winRule.kind === "firstTo" ? `first to ${view.winRule.rounds}` : "most rounds wins";
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
      <span className="opacity-70">
        Round {view.round + 1}
        {view.rounds ? ` of ${view.rounds}` : ""} · {rule}
      </span>
      {view.results.map((teamId, i) => {
        const team = teamById(state, teamId);
        return (
          <span
            key={i}
            title={team?.name ?? "Nobody"}
            className="size-4 rounded-full border animate-in zoom-in duration-500"
            style={{ backgroundColor: team?.color ?? "transparent" }}
          />
        );
      })}
      {ownPoints(view) &&
        state.teams.map((team) => (
          <span key={team.id} className="rounded px-2 py-0.5 font-semibold text-white tabular-nums" style={onColor(team.color)}>
            {view.points[team.id] ?? 0}
          </span>
        ))}
      {leader && (
        <span className="rounded px-2 py-0.5 font-semibold text-white" style={onColor(leader.color)}>
          {leader.name} wins the game
        </span>
      )}
    </div>
  );
}

export function Question({ question, slot, props }: { question?: QuestionView; slot: "Host" | "Screen" | "Player"; props: GameProps }) {
  if (!question) return null;
  const big = slot === "Screen";
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      {question.prompt && <p className={cn("font-heading font-bold", big ? "text-5xl" : "text-xl")}>{question.prompt}</p>}
      {/* Phones get no media while a reveal runs (see buzzerQuestionView), only the hint. */}
      {(question.media || (question.reveal && !question.reveal.done)) && <Media question={question} slot={slot} props={props} />}
      {question.answer !== undefined && (
        <p className={cn("rounded bg-green-600 px-3 py-1 font-semibold text-white", big ? "text-3xl" : "text-base")}>{question.answer}</p>
      )}
    </div>
  );
}

/** The question's media; with a gradual reveal the screen shows the effect and phones wait for it. */
function Media({ question, slot, props }: { question: QuestionView; slot: "Host" | "Screen" | "Player"; props: GameProps }) {
  const reveal = question.reveal;
  const running = reveal && !reveal.done;
  if (running && slot === "Player") return <p className="text-sm opacity-70">👀 Watch the screen</p>;
  const media = question.media;
  if (!media) return null;
  if (reveal && slot === "Screen" && isPictureReveal(reveal) && media.kind === "image") {
    return <RevealPicture media={media} reveal={reveal} serverNow={props.serverNow} />;
  }
  if (running && slot === "Screen" && reveal.kind === "reverse" && media.kind === "audio") {
    return <ReverseAudio media={media} playback={props.state.playback} />;
  }
  return <QuestionMedia media={media} slot={slot} playback={props.state.playback} onAction={props.media} />;
}

/**
 * Host buttons every round-based game shares: start, reveal, next, set winner by hand.
 * `pickMode` (category board): no start/next, picking a cell does that; the winner buttons only while a cell is played.
 */
export function HostRoundControls(props: GameProps & { revealLabel?: string; pickMode?: boolean; children?: ReactNode }) {
  const { view, state, game } = props;
  const lastRound = view.rounds !== null && view.round + 1 >= view.rounds;
  const decided = view.results.length > view.round;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {view.phase === "ready" && !props.pickMode && (
          <Button data-key="step" onClick={() => game("start", {})}>
            Start round
          </Button>
        )}
        {props.children}
        {(view.phase === "asking" || view.phase === "judging") && (
          <Button variant="outline" data-key="step" onClick={() => game("reveal", {})}>
            {props.revealLabel ?? "Reveal"}
          </Button>
        )}
        {decided && !lastRound && !props.pickMode && (
          <Button data-key="step" onClick={() => game("next", {})}>
            Next round ›
          </Button>
        )}
      </div>
      <div className={cn("flex flex-wrap items-center gap-2 text-sm", props.pickMode && view.phase === "ready" && "hidden")}>
        <span className="opacity-60">Round winner:</span>
        {state.teams.map((team, i) => (
          <button
            key={team.id}
            type="button"
            data-key={`winner-${i + 1}`}
            title={i < 9 ? `Key ${i + 1}` : undefined}
            className={cn("rounded px-2 py-1 text-white", view.results[view.round] === team.id && "ring-2 ring-foreground")}
            style={onColor(team.color)}
            onClick={() => game("setResult", { teamId: team.id })}
          >
            {team.name}
          </button>
        ))}
        <button
          type="button"
          data-key="winner-0"
          title="Key 0"
          className={cn("rounded border px-2 py-1", view.results[view.round] === null && "ring-2 ring-foreground")}
          onClick={() => game("setResult", { teamId: null })}
        >
          Nobody
        </button>
      </div>
    </div>
  );
}

/** Everyone's answers, best first. `onJudge` adds right/wrong buttons (free text). */
export function AnswerList(props: {
  state: ShowState;
  answers?: AnswerView[];
  format?: (a: AnswerView) => ReactNode;
  onJudge?: (playerId: string, correct: boolean) => void;
  big?: boolean;
}) {
  const { state, answers } = props;
  if (!answers?.length) return null;
  return (
    <ul className={cn("flex w-full max-w-xl flex-col gap-1", props.big && "text-2xl")}>
      {answers.map((a) => {
        const player = state.players.find((p) => p.id === a.playerId);
        const team = teamById(state, player?.teamId);
        return (
          <li key={a.playerId} className="flex items-center gap-3 rounded border px-3 py-1">
            <span className="w-28 truncate font-semibold" style={{ color: team?.color }}>
              {player?.name ?? "?"}
            </span>
            <span className="flex-1">{props.format ? props.format(a) : String(a.value)}</span>
            {a.correct === true && <span className="text-green-600">✓</span>}
            {a.correct === false && <span className="text-destructive">✗</span>}
            {props.onJudge && (
              <span className="flex gap-1">
                <Button size="xs" variant="outline" onClick={() => props.onJudge!(a.playerId, true)}>
                  ✓
                </Button>
                <Button size="xs" variant="outline" onClick={() => props.onJudge!(a.playerId, false)}>
                  ✗
                </Button>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Games where players arrange items on the phone (order, matching): the host's page. */
export function ArrangeHost<V extends OrderView | MatchView>({
  props,
  question,
  solutionLabel,
  solution,
  format,
}: {
  props: GameProps<V>;
  question?: QuestionView;
  solutionLabel: string;
  solution: ReactNode;
  format: (answer: AnswerView) => string;
}) {
  const { view, state } = props;
  return (
    <div className="flex flex-col items-center gap-3">
      <RoundInfo state={state} view={view} />
      <Question question={question} slot="Host" props={props} />
      <p className="text-sm opacity-70">{solutionLabel}:</p>
      {solution}
      <p className="text-center">
        {view.answeredCount} of {answerTotal(state, view.answeredCount)} answered ·{" "}
        <Countdown deadline={view.phase === "asking" ? view.deadline : undefined} serverNow={props.serverNow} />
      </p>
      <div className="w-full">
        <HostRoundControls {...props} />
      </div>
      <AnswerList state={state} answers={view.answers} format={format} />
    </div>
  );
}

/** The same games on the TV: the items while asking (`board`), then the solution and everyone's score. */
export function ArrangeScreen<V extends OrderView | MatchView>({
  props,
  board,
  solution,
  format,
}: {
  props: GameProps<V>;
  board: ReactNode;
  solution: ReactNode;
  format: (answer: AnswerView) => string;
}) {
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
              {view.answeredCount} of {answerTotal(state, view.answeredCount)} answered
            </span>
          </div>
          {board}
        </>
      )}
      {view.phase === "revealed" && (
        <>
          {solution}
          <AnswerList state={state} answers={view.answers} format={format} big />
        </>
      )}
    </div>
  );
}
