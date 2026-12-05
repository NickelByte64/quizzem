import type { MediaRef, Point } from "@quizzem/shared";
import type { MouseEvent } from "react";
import { mediaUrl } from "@/core/api/media";
import { cn } from "@/core/ui/utils";

export interface MapPin extends Point {
  color: string;
  /** Short text next to the pin (a name). */
  label?: string;
  /** The right spot: drawn as a star, lines from the other pins point to it. */
  target?: boolean;
}

/** A map image with pins. `onTap` gets the tapped spot (0–1 from the left/top). */
export function MapImage(props: {
  media: MediaRef;
  pins?: MapPin[];
  onTap?: (p: Point) => void;
  className?: string;
  /** Bigger pins and labels (TV screen). */
  big?: boolean;
  /** Called with width / height once the image has loaded (editor: stores the aspect ratio). */
  onAspect?: (aspect: number) => void;
}) {
  const pins = props.pins ?? [];
  const target = pins.find((p) => p.target);

  function tap(e: MouseEvent<HTMLDivElement>) {
    if (!props.onTap) return;
    const box = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    props.onTap({ x: clamp((e.clientX - box.left) / box.width), y: clamp((e.clientY - box.top) / box.height) });
  }

  return (
    <div className={cn("relative inline-block select-none", props.onTap && "cursor-crosshair", props.className)} onClick={tap}>
      <img
        src={mediaUrl(props.media)}
        alt="Map"
        draggable={false}
        className="block h-auto w-full rounded"
        onLoad={(e) => props.onAspect?.(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight))}
      />
      {target && (
        <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          {pins
            .filter((p) => !p.target)
            .map((p, i) => (
              <line
                key={i}
                x1={p.x * 100}
                y1={p.y * 100}
                x2={target.x * 100}
                y2={target.y * 100}
                stroke={p.color}
                strokeWidth={2}
                strokeDasharray="4 3"
                vectorEffect="non-scaling-stroke"
                className="animate-in fade-in duration-700"
              />
            ))}
        </svg>
      )}
      {pins.map((p, i) => (
        <span
          key={i}
          className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 items-center animate-in zoom-in duration-500"
          style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
        >
          {p.target ? (
            <span className={cn("[text-shadow:0_0_3px_black,0_0_1px_black]", props.big ? "text-6xl" : "text-3xl")} style={{ color: p.color }}>
              ★
            </span>
          ) : (
            <span className={cn("rounded-full border-2 border-white shadow", props.big ? "size-7" : "size-4")} style={{ backgroundColor: p.color }} />
          )}
          {p.label && (
            <span
              className={cn(
                "absolute top-full left-1/2 mt-0.5 -translate-x-1/2 rounded bg-black/70 px-1 whitespace-nowrap text-white",
                props.big ? "text-xl" : "text-xs",
              )}
            >
              {p.label}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
