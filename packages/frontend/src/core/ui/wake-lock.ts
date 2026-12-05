import { useEffect, useState } from "react";

/**
 * How the display is kept on:
 * - "lock": Screen Wake Lock API (https or localhost only, so the TV on the host laptop)
 * - "video": fallback for phones on `http://<LAN-IP>`: a tiny muted looping video, as playing video keeps screens on
 * - "none": neither works; the user should turn off auto-lock
 */
export type KeepAwake = "lock" | "video" | "none";

const hasWakeLockApi = () => typeof navigator !== "undefined" && "wakeLock" in navigator;

/** Keeps the display on while the page is visible (screen and phones). */
export function useWakeLock(): KeepAwake {
  const [mode] = useState<KeepAwake>(() => (hasWakeLockApi() ? "lock" : canPlayFallback() ? "video" : "none"));
  useEffect(() => (mode === "lock" ? holdWakeLock() : mode === "video" ? playFallbackVideo() : undefined), [mode]);
  return mode;
}

function holdWakeLock(): () => void {
  let lock: WakeLockSentinel | undefined;
  let active = true;
  const acquire = async () => {
    if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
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
}

function canPlayFallback(): boolean {
  return typeof HTMLCanvasElement !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;
}

/**
 * Plays a muted, looping, inline video (recorded here from a canvas, so no file ships with the app).
 * Browsers may only start it after a tap, so it is (re)started on every tap and when the tab is back.
 */
function playFallbackVideo(): () => void {
  let stopped = false;
  const video = document.createElement("video");
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute("muted", "");
  video.setAttribute("playsinline", "");
  video.setAttribute("aria-hidden", "true");
  // In the viewport (some browsers only keep the screen on for visible video), but practically invisible.
  Object.assign(video.style, { position: "fixed", bottom: "0", left: "0", width: "4px", height: "4px", opacity: "0.01", pointerEvents: "none" });
  document.body.append(video);

  let url: string | undefined;
  void recordLoop().then((source) => {
    if (stopped) return;
    if (typeof source === "string") {
      url = source;
      video.src = source;
    } else {
      video.srcObject = source;
    }
    play();
  });

  const play = () => {
    if (!stopped && document.visibilityState === "visible" && video.paused && (video.src || video.srcObject)) {
      video.play().catch(() => {
        // Needs a tap first: the next one starts it.
      });
    }
  };
  document.addEventListener("pointerdown", play, true);
  document.addEventListener("visibilitychange", play);
  return () => {
    stopped = true;
    document.removeEventListener("pointerdown", play, true);
    document.removeEventListener("visibilitychange", play);
    video.pause();
    video.remove();
    if (url) URL.revokeObjectURL(url);
  };
}

/** A two-second video of a canvas as a blob URL, or the live canvas stream where recording isn't possible. */
async function recordLoop(): Promise<string | MediaStream> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 16;
  const ctx = canvas.getContext("2d");
  let frame = 0;
  const draw = () => {
    if (!ctx) return;
    ctx.fillStyle = frame++ % 2 ? "#000" : "#010101";
    ctx.fillRect(0, 0, 16, 16);
  };
  draw();
  const stream = canvas.captureStream(10);
  const mime = ["video/mp4", "video/webm"].find((type) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type));
  if (!mime) {
    window.setInterval(draw, 500); // the live stream needs changing frames
    return stream;
  }
  const recorder = new MediaRecorder(stream, { mimeType: mime });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  const drawing = window.setInterval(draw, 100);
  const done = new Promise<void>((resolve) => (recorder.onstop = () => resolve()));
  recorder.start();
  await new Promise((resolve) => setTimeout(resolve, 2000));
  recorder.stop();
  await done;
  clearInterval(drawing);
  stream.getTracks().forEach((t) => t.stop());
  return URL.createObjectURL(new Blob(chunks, { type: mime }));
}
