import { describe, expect, it } from "vitest";
import type { RevealView } from "@quizzem/shared";
import { revealShown, revealWorth } from "./reveal-helpers";

const reveal = (over: Partial<RevealView> = {}): RevealView => ({
  kind: "zoom",
  seconds: 10,
  steps: [],
  earlyPoints: 3,
  elapsedMs: 0,
  done: false,
  snippet: 1,
  ...over,
});

describe("gradual reveal", () => {
  it("shows more over time, paused or running", () => {
    expect(revealShown(reveal({ startedAt: 1000 }), 6000)).toBe(0.5);
    expect(revealShown(reveal({ elapsedMs: 2000 }), 99_000)).toBe(0.2); // paused: no startedAt
    expect(revealShown(reveal({ startedAt: 1000 }), 61_000)).toBe(1);
    expect(revealShown(reveal({ done: true }), 0)).toBe(1);
  });

  it("is worth fewer points the more is shown, never below 1", () => {
    expect(revealWorth(reveal({ startedAt: 1000 }), 1000)).toBe(3);
    expect(revealWorth(reveal({ startedAt: 1000 }), 6000)).toBe(2);
    expect(revealWorth(reveal({ startedAt: 1000 }), 11_000)).toBe(1);
    expect(revealWorth(reveal({ kind: "snippets", snippet: 2 }), 0)).toBe(2);
    expect(revealWorth(reveal({ earlyPoints: 1 }), 0)).toBe(1);
  });
});
