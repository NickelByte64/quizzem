import type { Me, ShowState } from "@quizzem/shared";
import type { ShowClient } from "@/core/live/show-client";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/ui/utils";
import { currentGame } from "@/features/games/show-helpers";
import { onColor } from "@/core/ui/colors";

/** Joker per team (show setting): double points or a stand-in on one game. */

type Send = ShowClient["send"];

const JOKER_TEXT = { double: "double points!", standIn: "a stand-in plays for them!" } as const;

/** Teams with their joker on the current game. */
const jokerTeams = (state: ShowState) => state.teams.filter((t) => currentGame(state).jokerTeamIds?.includes(t.id));

/** "🃏 Red plays its joker: double points!" (screen, phones, host). */
export function JokerBanner({ state, big }: { state: ShowState; big?: boolean }) {
  const kind = state.joker?.kind;
  if (!kind) return null;
  return jokerTeams(state).map((team) => (
    <p
      key={team.id}
      className={cn("mx-auto mt-2 w-fit animate-in zoom-in-50 spin-in-6 rounded-lg px-4 py-1 font-bold text-white duration-700", big ? "text-3xl" : "text-sm")}
      style={onColor(team.color)}
    >
      🃏 {team.name} plays its joker: {JOKER_TEXT[kind]}
    </p>
  ));
}

/** Host: play / take back each team's joker, answer the phones' requests. */
export function JokerHost({ state, send }: { state: ShowState; send: Send }) {
  const joker = state.joker;
  if (!joker) return null;
  const game = currentGame(state);
  return (
    <div className="flex flex-col gap-1 border-t pt-2 text-sm">
      <span className="opacity-60">
        🃏 Joker ({joker.kind === "double" ? "double points" : "stand-in"}, up to game {joker.untilGame}){!joker.open && " · not now"}
      </span>
      {state.teams.map((team) => {
        const usedOn = joker.used[team.id];
        const here = usedOn === game.id;
        const requested = joker.requests.includes(team.id);
        const usedIndex = state.games.findIndex((g) => g.id === usedOn);
        return (
          <div key={team.id} className={cn("flex flex-wrap items-center gap-2", requested && "animate-pulse font-semibold")}>
            <span className="w-28 font-semibold" style={{ color: team.color }}>
              {team.name}
            </span>
            {here ? (
              <>
                <span>joker on this game</span>
                {/* Only before the game starts (then a joker could still be played too). */}
                {joker.open && (
                  <Button size="xs" variant="ghost" onClick={() => send("host:joker", { teamId: team.id, action: "cancel" })}>
                    Take back
                  </Button>
                )}
              </>
            ) : usedOn ? (
              <span className="opacity-60">used on game {usedIndex + 1}</span>
            ) : (
              <>
                {requested && <span>asks to play it!</span>}
                <Button
                  size="xs"
                  variant={requested ? "default" : "outline"}
                  disabled={!joker.open}
                  onClick={() => send("host:joker", { teamId: team.id, action: "play" })}
                >
                  {requested ? "Confirm joker" : "Play joker"}
                </Button>
                {requested && (
                  <Button size="xs" variant="ghost" onClick={() => send("host:joker", { teamId: team.id, action: "dismiss" })}>
                    Turn down
                  </Button>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Phone: ask to play the team's joker on this game (the host confirms). */
export function JokerRequest({ state, me, send }: { state: ShowState; me: Me; send: Send }) {
  const joker = state.joker;
  const teamId = state.players.find((p) => p.id === me.playerId)?.teamId;
  if (!joker || !teamId) return null;
  const usedOn = joker.used[teamId];
  if (usedOn) return usedOn === currentGame(state).id ? null : <p className="text-xs opacity-60">🃏 Joker used</p>;
  if (!joker.open) return <p className="text-xs opacity-60">🃏 Joker still available (until game {joker.untilGame})</p>;
  if (joker.requests.includes(teamId)) return <p className="text-sm font-semibold">🃏 Joker requested: the host decides…</p>;
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() =>
        confirm(
          joker.kind === "double"
            ? "Play your team's joker on this game? Double points if you win."
            : "Play your team's joker on this game? Someone else plays for you.",
        ) && send("joker:request", {})
      }
    >
      🃏 Play joker on this game
    </Button>
  );
}
