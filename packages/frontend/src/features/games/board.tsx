import type { BoardView, ShowState } from "@quizzem/shared";
import { cn } from "@/core/ui/utils";
import { categoryLabel, levelLabel } from "@/features/categories/use-categories";
import { BuzzerHostControls, BuzzerPlayer, BuzzerStage } from "@/features/games/buzzer";
import { type GameProps, Question } from "@/features/games/common";
import { teamById } from "@/features/games/helpers";

/** Category board: host picks a cell, it plays as a buzzer round, a correct answer earns the cell's points. */

/** A cell can be picked when it has a question, wasn't played and no other cell is being played. */
function canPick(view: BoardView, category: number, level: number): boolean {
  const cell = view.cells[category]?.[level - 1];
  const between = view.phase === "ready" || view.results.length > view.round;
  return !!cell && !cell.empty && !cell.played && between;
}

function Grid(props: { state: ShowState; view: BoardView; size: "sm" | "md" | "lg"; onPick?: (category: number, level: number) => void }) {
  const { state, view, size } = props;
  return (
    <div className="grid w-full gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, view.categories.length)}, minmax(0, 1fr))` }}>
      {view.categories.map((category, c) => (
        <div key={c} className="flex flex-col gap-2">
          <div
            className={cn(
              "flex items-center justify-center rounded px-2 text-center font-bold text-white",
              size === "lg" ? "h-20 text-2xl" : size === "md" ? "h-12 text-base" : "h-9 text-xs",
            )}
            style={{ backgroundColor: category.color }}
          >
            {categoryLabel(category)}
          </div>
          {view.cells[c].map((cell) => {
            const team = cell.played ? teamById(state, cell.teamId) : undefined;
            const current = view.pick?.category === c && view.pick.level === cell.level;
            const pickable = !!props.onPick && canPick(view, c, cell.level);
            return (
              <button
                key={cell.level}
                type="button"
                disabled={!pickable}
                onClick={() => props.onPick?.(c, cell.level)}
                title={`${category.name} · ${levelLabel(cell.level)}`}
                className={cn(
                  "flex items-center justify-center rounded border-2 font-heading font-black tabular-nums transition",
                  size === "lg" ? "h-24 text-5xl" : size === "md" ? "h-14 text-2xl" : "h-10 text-lg",
                  cell.empty && "border-dashed opacity-25",
                  cell.played && "opacity-40",
                  pickable && "cursor-pointer hover:scale-105 hover:bg-muted",
                  current && "animate-pulse ring-4 ring-foreground",
                )}
                style={team ? { backgroundColor: team.color, color: "white", borderColor: team.color } : { borderColor: category.color }}
              >
                {cell.empty ? "–" : cell.points}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Board points per team; the leader once nobody can catch up. */
function BoardScores({ state, view, big }: { state: ShowState; view: BoardView; big?: boolean }) {
  const leader = teamById(state, view.gameLeaderTeamId);
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {state.teams.map((team) => (
        <span
          key={team.id}
          className={cn("rounded px-3 py-1 font-semibold text-white tabular-nums", big ? "text-2xl" : "text-sm")}
          style={{ backgroundColor: team.color }}
        >
          {team.name}:{" "}
          <span key={view.boardPoints[team.id]} className="inline-block animate-in zoom-in duration-500">
            {view.boardPoints[team.id] ?? 0}
          </span>
        </span>
      ))}
      {leader && <span className={cn("font-semibold", big ? "text-2xl" : "text-sm")}>{leader.name} wins the board</span>}
    </div>
  );
}

function PickLabel({ view, big }: { view: BoardView; big?: boolean }) {
  if (!view.pick) return null;
  const category = view.categories[view.pick.category];
  const cell = view.cells[view.pick.category]?.[view.pick.level - 1];
  return (
    <p className={cn("rounded px-3 py-1 text-center font-semibold text-white", big ? "text-3xl" : "text-sm")} style={{ backgroundColor: category?.color }}>
      {categoryLabel(category)} · {levelLabel(view.pick.level)} · {cell?.points ?? 0} {cell?.points === 1 ? "point" : "points"}
    </p>
  );
}

export function BoardHost(props: GameProps<BoardView>) {
  const { state, view, game } = props;
  const done = view.rounds !== null && view.results.length >= view.rounds;
  return (
    <div className="flex flex-col gap-3">
      <BoardScores state={state} view={view} />
      {view.categories.length === 0 ? (
        <p className="text-center opacity-70">This board has no categories. Add some in the show editor.</p>
      ) : (
        <Grid state={state} view={view} size="md" onPick={(category, level) => game("pick", { category, level })} />
      )}
      {!view.pick && !done && view.categories.length > 0 && <p className="text-center opacity-70">Pick a cell to play it.</p>}
      {done && <p className="text-center font-semibold">All cells played. Award the game below.</p>}
      {view.pick && (
        <>
          <div className="flex justify-center">
            <PickLabel view={view} />
          </div>
          <Question question={view.question} slot="Host" props={props} />
          <BuzzerHostControls {...props} pickMode />
        </>
      )}
    </div>
  );
}

export function BoardScreen(props: GameProps<BoardView>) {
  const { state, view } = props;
  const playing = !!view.pick && view.phase !== "revealed";
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <BoardScores state={state} view={view} big />
      {view.pick && (
        <>
          <PickLabel view={view} big />
          <BuzzerStage {...props} />
        </>
      )}
      {!playing && (
        <div className="w-full max-w-6xl">
          <Grid state={state} view={view} size={view.pick ? "md" : "lg"} />
        </div>
      )}
    </div>
  );
}

export function BoardPlayer(props: GameProps<BoardView>) {
  const { view } = props;
  return (
    <div className="flex flex-1 flex-col items-center gap-4">
      <BoardScores state={props.state} view={view} />
      {view.pick ? <PickLabel view={view} /> : <p className="opacity-70">The host is picking a category…</p>}
      <BuzzerPlayer {...props} />
    </div>
  );
}
