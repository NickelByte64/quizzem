import { lazy, Suspense, type JSX } from "react";

/**
 * Each page is its own chunk: a phone loads the player page, not the editor (the shared parts, React and the
 * game components, come along once).
 */
const named = <K extends string>(load: () => Promise<Record<K, () => JSX.Element>>, name: K) => lazy(() => load().then((m) => ({ default: m[name] })));
const CategoriesView = named(() => import("@/features/categories/CategoriesView"), "CategoriesView");
const HistoryView = named(() => import("@/features/history/HistoryView"), "HistoryView");
const QuestionsView = named(() => import("@/features/questions/QuestionsView"), "QuestionsView");
const ShowEditorView = lazy(() => import("@/features/shows/ShowEditor").then((m) => ({ default: m.ShowEditorView })));
const ShowsView = named(() => import("@/features/shows/ShowsView"), "ShowsView");
const TasksView = named(() => import("@/features/tasks/TasksView"), "TasksView");
const HostView = named(() => import("@/views/HostView"), "HostView");
const PlayView = named(() => import("@/views/PlayView"), "PlayView");
const ScreenView = named(() => import("@/views/ScreenView"), "ScreenView");

/** Tiny path switch. Pages: live views (`views/`) and the host's library (`features/`). */
export function App(): JSX.Element {
  return (
    <Suspense fallback={<main className="min-h-dvh" />}>
      <Page />
    </Suspense>
  );
}

function Page(): JSX.Element {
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
