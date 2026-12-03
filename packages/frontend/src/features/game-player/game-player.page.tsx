import type { UUID } from "node:crypto";
import { useState, type JSX } from "react";
import { useParams } from "react-router";
import { ActiveQuestionView } from "~/src/features/game-player/components/active-question.view";
import { CategorySelectView } from "~/src/features/game-player/components/category-select.view";
import { PlayerScoreboardView } from "~/src/features/game-player/components/player-scoreboard.view";

/**
 * This page is used to display the game player view. It is accessed via the route /games/:gameId/players/:playerId.
 * The page is divided into three tabs: Categories, Question, and Scoreboard. Each tab displays a different view component.
 *
 * Users will get redirected to this page when they join a game as a player. The gameId and playerId are extracted from the URL parameters using the useParams hook.
 */
export function GamePlayerPage(): JSX.Element {
  const { gameId, playerId } = useParams<{ gameId: UUID; playerId: UUID }>();

  const [activeTab, setActiveTab] = useState<GamePlayerTabEnum>(
    GamePlayerTabs.QUESTION,
  );

  if (!gameId || !playerId) {
    return <div>Invalid game or player ID</div>;
  }

  return (
    <div>
      {TABS.map((tab) => (
        <button
          key={tab.identifier}
          onClick={() => setActiveTab(tab.identifier)}
        >
          {tab.label}
        </button>
      ))}

      {TABS.map(
        ({ Content, identifier }) =>
          identifier === activeTab && (
            <div key={identifier}>
              <Content gameId={gameId} playerId={playerId} />
            </div>
          ),
      )}
    </div>
  );
}

const GamePlayerTabs = {
  QUESTION: "QUESTION",
  CATEGORIES: "CATEGORIES",
  SCOREBOARD: "SCOREBOARD",
} as const;
type GamePlayerTabEnum = (typeof GamePlayerTabs)[keyof typeof GamePlayerTabs];

type TabContentProps = {
  gameId: UUID;
  playerId: UUID;
};
const TABS = [
  {
    identifier: GamePlayerTabs.QUESTION,
    label: "Question",
    Content: ({ gameId, playerId }: Readonly<TabContentProps>) => (
      <ActiveQuestionView gameId={gameId} playerId={playerId} />
    ),
  },
  {
    identifier: GamePlayerTabs.CATEGORIES,
    label: "Categories",
    Content: ({ gameId, playerId }: Readonly<TabContentProps>) => (
      <CategorySelectView gameId={gameId} playerId={playerId} />
    ),
  },
  {
    identifier: GamePlayerTabs.SCOREBOARD,
    label: "Scoreboard",
    Content: ({ gameId, playerId }: Readonly<TabContentProps>) => (
      <PlayerScoreboardView gameId={gameId} playerId={playerId} />
    ),
  },
];
