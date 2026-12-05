import { useEffect } from "react";

/** Keeps the display on while the page is visible (screen and phones). Ignored where unsupported. */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let active = true;
    const acquire = async () => {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator) || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (active) lock = next;
        else void next.release();
      } catch {
        // Denied (battery saver, no user gesture yet): the screen may sleep, nothing else breaks.
      }
    };
    // The lock is released whenever the tab is hidden.
    const onVisible = () => void acquire();
    void acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, []);
}
