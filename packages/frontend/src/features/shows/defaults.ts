import { DEFAULT_LEVEL_POINTS, type GameConfigs, type GameType } from "@quizzem/shared";
import { blankQuestion } from "@/features/questions/model";
import { blankTask } from "@/features/tasks/model";

/** Config a game gets when the editor switches it to `type`. `title` names a new physical task. */
export function defaultConfig<T extends GameType>(type: T, title = ""): GameConfigs[T] {
  const configs: GameConfigs = {
    buzzer: { questions: [], answerSec: 0, wrong: "lockout", earlyPoints: 0, winRule: { kind: "firstTo", rounds: 3 } },
    choice: { questions: [blankQuestion("choice")], timeLimitSec: 20, winRule: { kind: "mostAfterAll" } },
    estimate: { questions: [blankQuestion("estimate")], timeLimitSec: 30, winRule: { kind: "mostAfterAll" } },
    text: { questions: [blankQuestion("text")], timeLimitSec: 30, winRule: { kind: "mostAfterAll" } },
    map: { questions: [blankQuestion("map")], timeLimitSec: 30, winRule: { kind: "mostAfterAll" } },
    order: { questions: [blankQuestion("order")], timeLimitSec: 45, partial: false, winRule: { kind: "mostAfterAll" } },
    match: { questions: [blankQuestion("match")], timeLimitSec: 60, partial: false, winRule: { kind: "mostAfterAll" } },
    physical: { task: blankTask(title), rounds: 1, winRule: { kind: "firstTo", rounds: 1 } },
    board: { categories: [], points: [...DEFAULT_LEVEL_POINTS], answerSec: 0, wrong: "lockout", questions: [] },
  };
  return configs[type];
}

export { TEAM_COLORS } from "@quizzem/shared";
