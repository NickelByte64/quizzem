import type { AnswerView, MapView, Point, ShowState } from "@quizzem/shared";
import { useState } from "react";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/ui/utils";
import { AnswerList, Countdown, type GameProps, HostRoundControls, Question, RoundInfo } from "@/features/games/common";
import { myTeam, playerName, teamById } from "@/features/games/helpers";
import { type MapPin, MapImage } from "@/features/games/map-image";

/** Map guess ("Wo liegt was?"): everyone taps a spot on the map, the closest tap wins. */

const formatMap = (a: AnswerView) => (a.diff !== undefined ? `off by ${a.diff} % of the map` : "–");

/** One pin per answer in the player's team color, plus the right spot once known. */
function pins(state: ShowState, view: MapView, names: boolean): MapPin[] {
  const list: MapPin[] = (view.answers ?? []).map((a) => {
    const [x, y] = a.value as number[];
    const player = state.players.find((p) => p.id === a.playerId);
    return { x, y, color: teamById(state, player?.teamId)?.color ?? "#888", label: names ? playerName(state, a.playerId) : undefined };
  });
  if (view.target) list.push({ ...view.target, color: "#facc15", target: true, label: view.label });
  return list;
}

/** The question without its media: the media is the map, drawn separately. */
function question(view: MapView) {
  return view.question ? { ...view.question, media: undefined, answer: undefined } : undefined;
}

export function MapHost(props: GameProps<MapView>) {
  const { view, state } = props;
  return (
    <div className="flex flex-col gap-3">
      <RoundInfo state={state} view={view} />
      <Question question={question(view)} slot="Host" props={props} />
      {view.map && <MapImage media={view.map} pins={pins(state, view, true)} className="mx-auto max-w-xl" />}
      <p className="text-center">
        {view.answeredCount} of {state.players.length} answered ·{" "}
        <Countdown deadline={view.phase === "asking" ? view.deadline : undefined} serverNow={props.serverNow} />
      </p>
      <HostRoundControls {...props} />
      <AnswerList state={state} answers={view.answers} format={formatMap} />
    </div>
  );
}

export function MapScreen(props: GameProps<MapView>) {
  const { view, state } = props;
  const revealed = view.phase === "revealed";
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <RoundInfo state={state} view={view} />
      <Question question={question(view)} slot="Screen" props={props} />
      {view.phase === "asking" && (
        <div className="flex items-center gap-6 text-2xl">
          <Countdown deadline={view.deadline} serverNow={props.serverNow} big />
          <span>
            {view.answeredCount} of {state.players.length} answered
          </span>
        </div>
      )}
      {view.map && view.phase !== "ready" && (
        <MapImage media={view.map} pins={revealed ? pins(state, view, true) : []} className="w-full max-w-5xl" big />
      )}
      {revealed && view.label && <p className="text-3xl font-semibold">★ {view.label}</p>}
      {revealed && <AnswerList state={state} answers={view.answers} format={formatMap} big />}
    </div>
  );
}

export function MapPlayer(props: GameProps<MapView>) {
  const { view, state, me, game } = props;
  const team = myTeam(state, me);
  const [spot, setSpot] = useState<Point>();
  const [zoom, setZoom] = useState(false);
  const open = view.phase === "asking" && (!view.deadline || props.serverNow() < view.deadline);
  const mine = Array.isArray(view.myAnswer) ? { x: view.myAnswer[0], y: view.myAnswer[1] } : undefined;
  const revealed = view.phase === "revealed";
  // Reset the unsent pin when a new round starts.
  const [round, setRound] = useState(view.round);
  if (round !== view.round) {
    setRound(view.round);
    setSpot(undefined);
  }

  if (view.phase === "ready" || !view.map) return <p className="m-auto text-xl opacity-70">Get ready…</p>;

  const shown: MapPin[] = revealed
    ? pins(state, view, true)
    : mine || spot
      ? [{ ...(mine ?? spot)!, color: team?.color ?? "#888", label: "You" }]
      : [];

  return (
    <div className="flex w-full flex-1 flex-col items-center gap-3">
      <Question question={question(view)} slot="Player" props={props} />
      {view.phase === "asking" && <Countdown deadline={view.deadline} serverNow={props.serverNow} />}
      <div className="w-full overflow-auto rounded border">
        <MapImage
          media={view.map}
          pins={shown}
          onTap={open && !mine ? setSpot : undefined}
          className={cn("transition-[width]", zoom ? "w-[250%]" : "w-full")}
        />
      </div>
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => setZoom(!zoom)}>
          {zoom ? "Zoom out" : "Zoom in"}
        </Button>
        {open && !mine && (
          <Button
            disabled={!spot}
            style={{ backgroundColor: team?.color }}
            onClick={() => {
              if (!spot) return;
              navigator.vibrate?.(40);
              game("answer", { value: [spot.x, spot.y], pressedAt: props.serverTime() });
            }}
          >
            Lock in
          </Button>
        )}
      </div>
      <p className="text-lg font-semibold">
        {revealed ? resultText(props) : mine ? "Answer locked in." : open ? (spot ? "Move the pin or lock it in." : "Tap the map.") : "Answers are closed."}
      </p>
      {revealed && <AnswerList state={state} answers={view.answers} format={formatMap} />}
    </div>
  );
}

function resultText({ view, state, me }: GameProps<MapView>): string {
  const winner = state.teams.find((t) => t.id === view.results[view.round]);
  if (!winner) return "Nobody wins this round.";
  return winner.id === myTeam(state, me)?.id ? "Your team wins this round!" : `${winner.name} wins this round.`;
}
