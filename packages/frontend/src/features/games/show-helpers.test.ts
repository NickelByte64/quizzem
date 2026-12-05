import { describe, expect, it } from "vitest";
import type { ShowState } from "@quizzem/shared";
import { answerTotal, gamePointsFor } from "./show-helpers";

const state = (over: Partial<ShowState>): ShowState => over as ShowState;

describe("show helpers", () => {
  it("counts connected players, and anyone who answered before dropping off", () => {
    const players = [
      { id: "a", connected: true },
      { id: "b", connected: false },
      { id: "c", connected: true },
    ] as ShowState["players"];
    expect(answerTotal(state({ players }), 0)).toBe(2);
    expect(answerTotal(state({ players }), 3)).toBe(3);
  });

  it("doubles a game's points for a team with its double joker on it", () => {
    const games = [{ id: "g", points: 2, jokerTeamIds: ["red"] }] as ShowState["games"];
    const joker = { kind: "double" } as ShowState["joker"];
    expect(gamePointsFor(state({ games, currentGameIndex: 0, joker }), "red")).toBe(4);
    expect(gamePointsFor(state({ games, currentGameIndex: 0, joker }), "blue")).toBe(2);
    expect(gamePointsFor(state({ games, currentGameIndex: 0 }), "red")).toBe(2);
  });
});
