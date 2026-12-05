import type { GameType } from "@quizzem/shared";
import type { ComponentType } from "react";
import { AnswersHost, AnswersPlayer, AnswersScreen } from "@/features/games/answers";
import { BoardHost, BoardPlayer, BoardScreen } from "@/features/games/board";
import { BuzzerHost, BuzzerPlayer, BuzzerScreen } from "@/features/games/buzzer";
import type { GameProps } from "@/features/games/common";
import { MapHost, MapPlayer, MapScreen } from "@/features/games/map";
import { MatchHost, MatchPlayer, MatchScreen } from "@/features/games/match";
import { OrderHost, OrderPlayer, OrderScreen } from "@/features/games/order";
import { PhysicalHost, PhysicalPlayer, PhysicalScreen } from "@/features/games/physical";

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
  map: { label: "Map guess", Host: MapHost, Screen: MapScreen, Player: MapPlayer },
  order: { label: "Order game", Host: OrderHost, Screen: OrderScreen, Player: OrderPlayer },
  match: { label: "Matching game", Host: MatchHost, Screen: MatchScreen, Player: MatchPlayer },
  physical: { label: "Physical game", Host: PhysicalHost, Screen: PhysicalScreen, Player: PhysicalPlayer },
  board: { label: "Category board", Host: BoardHost, Screen: BoardScreen, Player: BoardPlayer },
};
