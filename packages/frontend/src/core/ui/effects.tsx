import { useState, useSyncExternalStore } from "react";
import { sound } from "@/core/ui/sounds";

/** Shown on the screen until the browser allows sound (needs one click on the page). */
export function SoundButton() {
  const blocked = useSyncExternalStore(sound.subscribe, () => sound.blocked);
  if (!blocked) return null;
  return (
    <button
      type="button"
      className="fixed bottom-4 left-4 z-20 rounded-lg bg-white/90 px-4 py-2 font-semibold text-black shadow-lg"
      onClick={() => void sound.enable()}
    >
      🔊 Click to enable sound
    </button>
  );
}

const PIECES = 90;

/** Falling paper confetti in the given colors (CSS animation, see index.css). */
export function Confetti({ colors }: { colors: string[] }) {
  // Random once per mount, not on every render.
  const [pieces] = useState(() =>
    Array.from({ length: PIECES }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 3,
      duration: 3 + Math.random() * 3,
      size: 6 + Math.random() * 8,
      rotate: Math.random() * 360,
      color: colors[i % colors.length],
    })),
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti absolute top-0 block"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.5,
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            rotate: `${p.rotate}deg`,
          }}
        />
      ))}
    </div>
  );
}
