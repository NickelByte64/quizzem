import type { GameType } from "@quizzem/shared";
import type { ComponentType } from "react";
import { AnswersHost, AnswersPlayer, AnswersScreen } from "./answers";
import { BuzzerHost, BuzzerPlayer, BuzzerScreen } from "./buzzer";
import type { GameProps } from "./common";
import { PhysicalHost, PhysicalPlayer, PhysicalScreen } from "./physical";

interface GameUi {
  label: string;
  Host: ComponentType<GameProps<any>>;
  Screen: ComponentType<GameProps<any>>;
  Player: ComponentType<GameProps<any>>;
}

const answers = { Host: AnswersHost, Screen: AnswersScreen, Player: AnswersPlayer };

export const GAME_UI: Record<GameType, GameUi> = {
  buzzer: { label: "Buzzer quiz", Host: BuzzerHost, Screen: BuzzerScreen, Player: BuzzerPlayer },
  choice: { label: "Multiple choice", ...answers },
  estimate: { label: "Estimate", ...answers },
  text: { label: "Free text", ...answers },
  physical: { label: "Physical game", Host: PhysicalHost, Screen: PhysicalScreen, Player: PhysicalPlayer },
};
