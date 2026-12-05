import type { ShowDoc, ShowListItem } from "@quizzem/shared";
import { useEffect, useState, type JSX } from "react";
import { LibraryNav } from "@/core/ui/host-page";
import { PinForm } from "@/core/ui/pin-form";
import { Button } from "@/core/ui/button";
import { buttonVariants } from "@/core/ui/button-variants";
import { api, ApiError, downloadFile, uploadFile, needsPin, pinMessage } from "@/core/api/api";
import { setHostPin } from "@/core/api/host-pin";
import { ShrinkOldPictures } from "@/features/media/shrink-old-pictures";

/** `/host/shows`: the show library. */
export function ShowsView(): JSX.Element {
  const [shows, setShows] = useState<ShowListItem[]>();
  const [error, setError] = useState<ApiError>();
  const [reload, setReload] = useState(0);

  useEffect(() => {
    api<ShowListItem[]>("GET", "/shows").then(
      (list) => {
        setShows(list);
        setError(undefined);
      },
      (err: ApiError) => setError(err),
    );
  }, [reload]);

  async function run(fn: () => Promise<unknown>) {
    try {
      await fn();
      setReload((n) => n + 1);
    } catch (err) {
      setError(err as ApiError);
    }
  }

  if (needsPin(error)) {
    return (
      <main className="flex min-h-dvh p-4">
        <PinForm
          message={pinMessage(error)}
          onSubmit={(pin) => {
            setHostPin(pin);
            setReload((n) => n + 1);
          }}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-heading text-2xl font-bold">Shows</h1>
        <LibraryNav />
      </header>
      {error && <p className="text-destructive">{error.message}</p>}
      {!shows && !error && <p className="opacity-60">Loading…</p>}
      {shows?.map((show) => (
        <div key={show.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
          <a className="flex-1 font-semibold hover:underline" href={`/host/shows/${show.id}`}>
            {show.title}
          </a>
          <span className="text-sm opacity-60">
            {show.games} games{show.inUse && " · playing now"}
          </span>
          <a className={buttonVariants({ size: "sm", variant: "outline" })} href={`/host/shows/${show.id}`}>
            Edit
          </a>
          <Button size="sm" variant="outline" onClick={() => void run(() => downloadFile(`/shows/${show.id}/export`, "show.zip"))}>
            Export
          </Button>
          <Button size="sm" variant="outline" onClick={() => void run(() => api("POST", `/shows/${show.id}/duplicate`))}>
            Duplicate
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={show.inUse}
            title={show.inUse ? "The running match uses this show" : undefined}
            onClick={() => confirm(`Delete "${show.title}"?`) && void run(() => api("DELETE", `/shows/${show.id}`))}
          >
            Delete
          </Button>
        </div>
      ))}
      <div className="flex gap-2">
        <Button
          onClick={() =>
            void run(async () => {
              const show = await api<ShowDoc>("POST", "/shows");
              location.href = `/host/shows/${show.id}`;
            })
          }
        >
          New show
        </Button>
        <label className={buttonVariants({ variant: "outline" })}>
          Import .zip
          <input
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void run(() => uploadFile("/shows/import", file));
            }}
          />
        </label>
      </div>
      {shows && <ShrinkOldPictures />}
      <p className="text-sm opacity-60">Changes apply to the next match. Start it from the host page with “New match…”.</p>
    </main>
  );
}
