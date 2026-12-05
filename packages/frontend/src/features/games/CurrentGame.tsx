import type { GameView } from "@quizzem/shared";
import type { GameProps } from "@/features/games/common";
import { GAME_UI } from "@/features/games/registry";

type Slot = "Host" | "Screen" | "Player";

/** Renders the current game's component for this view. */
export function CurrentGame({ slot, ...props }: GameProps<GameView> & { slot: Slot }) {
  const Component = GAME_UI[props.view.type][slot];
  // key: fresh component state (inputs, pressed flags) per game and round
  return <Component key={`${props.state.currentGameIndex}-${props.view.round}`} {...props} />;
}
