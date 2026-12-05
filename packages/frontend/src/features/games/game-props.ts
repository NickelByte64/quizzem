import type { GameCommand } from "@quizzem/shared";
import type { GameProps } from "@/features/games/common";
import type { useShow } from "@/core/live/show-client";

/** Props for the current game's components, once state has arrived. */
export function gameProps(show: ReturnType<typeof useShow>): GameProps | undefined {
  const { state, me, client } = show;
  if (!state || !me) return undefined;
  return {
    state,
    view: state.current,
    me,
    game: (command, data) => show.send("game", { command, data } as GameCommand),
    serverNow: () => client.clock.toServerTime() ?? Date.now(),
    serverTime: (timeStamp) => client.clock.toServerTime(timeStamp),
    media: (action) => show.send("host:media", { action }),
  };
}
