import { createBrowserRouter } from "react-router";
import { GlobalLayout } from "~/src/components/global/layout";
import { GameDetailsPage } from "~/src/features/game-detail/game-detail.page";
import { GamePlayerPage } from "~/src/features/game-player/game-player.page";
import { GamePage } from "~/src/features/game/game.page";
import { HomePage } from "~/src/features/home/home.page";
import { QuestionPage } from "~/src/features/question/question.page";

export const ROUTES = [
  { path: "/", name: "Home" },
  { path: "/host", name: "Host" },
  { path: "/games", name: "Games" },
  { path: "/player", name: "Player" },
  { path: "/questions", name: "Questions" },
];

export const ROUTER = createBrowserRouter([
  {
    path: "/",
    Component: GlobalLayout,
    children: [
      { index: true, element: <HomePage /> },
      // {
      //   path: "host",
      //   element: <HostPage />,
      // },
      {
        path: "games",
        children: [
          { index: true, element: <GamePage /> },
          { path: ":id", element: <GamePage /> },
          { path: ":id/details", element: <GameDetailsPage /> },
        ],
      },
      // {
      //   path: "player",
      //   children: [],
      //   element: <PlayerPage />,
      // },
      {
        path: "questions",
        element: <QuestionPage />,
        children: [{ path: ":id", element: <QuestionPage /> }],
      },
    ],
  },
  {
    path: "games/:gameId/players/:playerId",
    element: <GamePlayerPage />,
  },
]);
