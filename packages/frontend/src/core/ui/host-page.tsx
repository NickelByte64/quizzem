import type { JSX, ReactNode } from "react";
import { type ApiError, needsPin, pinMessage } from "@/core/api/api";
import { setHostPin } from "@/core/api/host-pin";
import { cn } from "@/core/ui/utils";
import { PinForm } from "./pin-form";

const LINKS: [string, string][] = [
  ["/host/shows", "Shows"],
  ["/host/questions", "Questions"],
  ["/host/tasks", "Tasks"],
  ["/host/categories", "Categories"],
  ["/host/history", "History"],
];

/** Frame of the host's library pages: title, navigation, PIN form on 401, error line. */
export function HostPage(props: { title: string; error?: ApiError; onPin: () => void; children: ReactNode }): JSX.Element {
  if (needsPin(props.error)) {
    return (
      <main className="flex min-h-dvh p-4">
        <PinForm
          message={pinMessage(props.error)}
          onSubmit={(pin) => {
            setHostPin(pin);
            props.onPin();
          }}
        />
      </main>
    );
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-heading text-2xl font-bold">{props.title}</h1>
        <LibraryNav />
      </header>
      {props.error && <p className="text-destructive">{props.error.message}</p>}
      {props.children}
    </main>
  );
}

export function LibraryNav(): JSX.Element {
  return (
    <nav className="flex flex-wrap gap-x-3 text-sm">
      <a className="underline" href="/host">
        ‹ Match
      </a>
      {LINKS.map(([href, label]) => (
        <a key={href} href={href} className={cn("underline", location.pathname === href && "font-semibold no-underline")}>
          {label}
        </a>
      ))}
    </nav>
  );
}
