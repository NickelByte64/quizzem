import type { RevealView } from "@quizzem/shared";
import { PICTURE_REVEALS } from "@quizzem/shared";

/** Gradual reveal math, shared by the screen, host and phones. */

/** How much of the picture is shown, 0–1. */
export function revealShown(reveal: RevealView, serverNow: number): number {
  if (reveal.done) return 1;
  const ms = reveal.elapsedMs + (reveal.startedAt ? serverNow - reveal.startedAt : 0);
  return Math.min(1, Math.max(0, ms / (reveal.seconds * 1000)));
}

/** What a correct answer is worth right now (same rule as the server). */
export function revealWorth(reveal: RevealView, serverNow: number): number {
  const max = reveal.earlyPoints;
  if (max <= 1) return 1;
  if (reveal.kind === "snippets") return Math.max(1, max - Math.max(0, reveal.snippet - 1));
  if (!PICTURE_REVEALS.includes(reveal.kind)) return 1;
  return Math.max(1, Math.ceil(max * (1 - revealShown(reveal, serverNow))));
}

export const isPictureReveal = (reveal?: RevealView) => !!reveal && PICTURE_REVEALS.includes(reveal.kind);
