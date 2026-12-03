import type { JSX } from "react";
import { ShowEditorView } from "@/editor/ShowEditor";
import { HistoryView } from "@/views/HistoryView";
import { HostView } from "@/views/HostView";
import { PlayView } from "@/views/PlayView";
import { ScreenView } from "@/views/ScreenView";
import { ShowsView } from "@/views/ShowsView";

/** Tiny path switch; a router can come once there are more pages. */
export function App(): JSX.Element {
  const editing = /^\/host\/shows\/([\w-]+)$/.exec(location.pathname);
  if (editing) return <ShowEditorView id={editing[1]} />;
  switch (location.pathname) {
    case "/host/shows":
      return <ShowsView />;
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
