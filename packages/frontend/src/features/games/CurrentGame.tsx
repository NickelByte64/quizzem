import type { GameView } from "@quizzem/shared";
import type { GameProps } from "@/features/games/common";
import { MemorizeHost, MemorizeRecap, MemorizeStage } from "@/features/games/memorize";
import { GAME_UI } from "@/features/games/registry";

type Slot = "Host" | "Screen" | "Player";

/** Renders the current game's component for this view. The memory stage (any game) is handled here. */
export function CurrentGame({ slot, ...props }: GameProps<GameView> & { slot: Slot }) {
  const Component = GAME_UI[props.view.type][slot];
  const key = `${props.state.currentGameIndex}-${props.view.round}`;
  if (slot !== "Host" && props.view.phase === "memorizing") return <MemorizeStage key={key} slot={slot} {...props} />;
  // key: fresh component state (inputs, pressed flags) per game and round
  const game = <Component key={key} {...props} />;
  if (slot === "Host") {
    return (
      <div className="flex flex-col gap-3">
        <MemorizeHost {...props} />
        {game}
      </div>
    );
  }
  return (
    <>
      {game}
      <MemorizeRecap view={props.view} big={slot === "Screen"} />
    </>
  );
}
