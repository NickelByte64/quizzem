import { useEffect, useState } from "react";

/** TV: a small button (and the F key) for fullscreen; hidden while in fullscreen or where the browser can't. */
export function FullscreenButton() {
  const [full, setFull] = useState(() => typeof document !== "undefined" && !!document.fullscreenElement);
  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement);
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "f" || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea")) return;
      toggle();
    };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  if (full || !document.fullscreenEnabled) return null;
  return (
    <button
      type="button"
      title="Fullscreen (F)"
      className="fixed right-4 bottom-4 z-20 rounded-lg bg-white/10 px-3 py-2 text-sm opacity-40 transition hover:opacity-100"
      onClick={toggle}
    >
      ⛶ Fullscreen
    </button>
  );
}

function toggle(): void {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  else void document.documentElement.requestFullscreen().catch(() => undefined);
}
