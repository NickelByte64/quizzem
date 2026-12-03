import type { JSX } from "react";
import { HostView } from "@/views/HostView";
import { PlayView } from "@/views/PlayView";
import { ScreenView } from "@/views/ScreenView";

/** Tiny path switch; a router can come once there are more pages. */
export function App(): JSX.Element {
  switch (location.pathname) {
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
