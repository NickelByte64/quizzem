import { useEffect } from "react";

/**
 * Keyboard shortcuts on the host page. Each key clicks the button marked `data-key="…"` (the first enabled one),
 * so a shortcut always does exactly what that button does:
 * - Space: the round's next step (start, reveal, next round)
 * - ← / →: previous / next game
 * - 1–9: the round winner (team 1, 2, …), 0: nobody
 */
export const HOST_KEYS_HINT = "Keys: Space next step · ←/→ game · 1–9 round winner, 0 nobody";

const KEYS: Record<string, string> = { " ": "step", ArrowLeft: "prev-game", ArrowRight: "next-game" };

export function useHostKeys(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable=true]")) return;
      const key = KEYS[e.key] ?? (/^[0-9]$/.test(e.key) ? `winner-${e.key}` : undefined);
      if (!key) return;
      const button = [...document.querySelectorAll<HTMLButtonElement>(`[data-key="${key}"]`)].find((b) => !b.disabled);
      if (!button) return;
      // Also stops Space from clicking whatever button has the focus.
      e.preventDefault();
      button.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
