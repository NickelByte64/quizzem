import type { GameConfigs, GameType } from "@quizzem/shared";

/** Config a game gets when the editor switches it to `type`. */
export function defaultConfig<T extends GameType>(type: T): GameConfigs[T] {
  const configs: GameConfigs = {
    buzzer: { questions: [], winRule: { kind: "firstTo", rounds: 3 } },
    choice: { questions: [{ prompt: "", options: ["", ""], correct: 0 }], timeLimitSec: 20, winRule: { kind: "mostAfterAll" } },
    estimate: { questions: [{ prompt: "", answer: NaN }], timeLimitSec: 30, winRule: { kind: "mostAfterAll" } },
    text: { questions: [{ prompt: "" }], timeLimitSec: 30, winRule: { kind: "mostAfterAll" } },
    physical: { instructions: "", timer: "none", seconds: 60, rounds: 1, winRule: { kind: "firstTo", rounds: 1 } },
  };
  return configs[type];
}

export const TEAM_COLORS = ["#dc2626", "#2563eb", "#16a34a", "#ca8a04", "#9333ea", "#ea580c", "#0891b2", "#db2777"];
