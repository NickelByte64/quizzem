import type { JSX } from "react";
import { CategoriesView } from "@/features/categories/CategoriesView";
import { HistoryView } from "@/features/history/HistoryView";
import { QuestionsView } from "@/features/questions/QuestionsView";
import { ShowEditorView } from "@/features/shows/ShowEditor";
import { ShowsView } from "@/features/shows/ShowsView";
import { TasksView } from "@/features/tasks/TasksView";
import { HostView } from "@/views/HostView";
import { PlayView } from "@/views/PlayView";
import { ScreenView } from "@/views/ScreenView";

/** Tiny path switch. Pages: live views (`views/`) and the host's library (`features/`). */
export function App(): JSX.Element {
  const editing = /^\/host\/shows\/([\w-]+)$/.exec(location.pathname);
  if (editing) return <ShowEditorView id={editing[1]} />;
  switch (location.pathname) {
    case "/host/shows":
      return <ShowsView />;
    case "/host/questions":
      return <QuestionsView />;
    case "/host/tasks":
      return <TasksView />;
    case "/host/categories":
      return <CategoriesView />;
    case "/host/history":
      return <HistoryView />;
    case "/host":
      return <HostView />;
    case "/screen":
      return <ScreenView />;
    case "/play":
      return <PlayView />;
    default:
      return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-4 text-xl">
          <h1 className="font-heading text-4xl font-bold">Quizzem</h1>
          <a className="underline" href="/play">
            Play
          </a>
          <a className="underline" href="/screen">
            Screen
          </a>
          <a className="underline" href="/host">
            Host
          </a>
        </main>
      );
  }
}
