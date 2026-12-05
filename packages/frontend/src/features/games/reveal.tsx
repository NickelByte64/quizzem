import type { MediaRef, Playback, RevealView } from "@quizzem/shared";
import { useEffect, useRef, useState } from "react";
import { mediaUrl } from "@/core/api/media";
import { cn } from "@/core/ui/utils";
import { useServerNow } from "@/features/games/helpers";
import { revealShown } from "@/features/games/reveal-helpers";

/** Gradual reveal of a buzzer question's media: zoom/blur/pixelate pictures, reversed audio. */

/** The picture, revealed over time (screen). */
export function RevealPicture({ media, reveal, serverNow }: { media: MediaRef; reveal: RevealView; serverNow: () => number }) {
  const now = useServerNow(serverNow, 100);
  const shown = revealShown(reveal, now);
  const hidden = 1 - shown;
  if (reveal.kind === "pixelate") return <PixelatedImage src={mediaUrl(media)} shown={shown} />;
  return (
    <div className="max-h-[50vh] max-w-full overflow-hidden rounded-lg shadow-lg">
      <img
        src={mediaUrl(media)}
        alt=""
        className="max-h-[50vh] max-w-full object-contain"
        style={
          reveal.kind === "zoom"
            ? { transform: `scale(${1 + 7 * hidden})`, transition: "transform 100ms linear" }
            : { filter: `blur(${Math.round(40 * hidden)}px)` }
        }
      />
    </div>
  );
}

/** Coarse blocks that get finer: draws the picture small, then scales it up without smoothing. */
function PixelatedImage({ src, shown }: { src: string; shown: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement>();

  useEffect(() => {
    const img = new Image();
    img.onload = () => setImage(img);
    img.src = src;
  }, [src]);

  // From ~8 blocks across to full detail; squared so it stays blocky for a while.
  const blocks = Math.round(8 + (image?.naturalWidth ?? 800) * shown * shown);
  useEffect(() => {
    const el = canvas.current;
    if (!el || !image) return;
    el.width = image.naturalWidth;
    el.height = image.naturalHeight;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const w = Math.min(image.naturalWidth, blocks);
    const h = Math.max(1, Math.round((w * image.naturalHeight) / image.naturalWidth));
    const small = document.createElement("canvas");
    small.width = w;
    small.height = h;
    small.getContext("2d")?.drawImage(image, 0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, w, h, 0, 0, el.width, el.height);
  }, [image, blocks]);

  return <canvas ref={canvas} className="max-h-[50vh] max-w-full rounded-lg object-contain shadow-lg" />;
}

/** Plays an audio file backwards (screen), following the host's play/pause/restart. */
export function ReverseAudio({ media, playback }: { media: MediaRef; playback: Playback }) {
  const ctx = useRef<AudioContext>(undefined);
  const [buffer, setBuffer] = useState<AudioBuffer>();
  const [blocked, setBlocked] = useState(false);
  const source = useRef<AudioBufferSourceNode>(undefined);
  // Where in the reversed clip playback stands (seconds) and when it last started.
  const offset = useRef(0);
  const startedAt = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const audio = (ctx.current ??= new AudioContext());
    void fetch(mediaUrl(media))
      .then((r) => r.arrayBuffer())
      .then((data) => audio.decodeAudioData(data))
      .then((decoded) => {
        for (let c = 0; c < decoded.numberOfChannels; c++) decoded.getChannelData(c).reverse();
        if (!cancelled) setBuffer(decoded);
      });
    return () => {
      cancelled = true;
    };
  }, [media]);

  useEffect(() => {
    offset.current = 0;
  }, [playback.rev]);

  useEffect(() => {
    const audio = ctx.current;
    if (!audio || !buffer) return;
    const stop = () => {
      if (!source.current) return;
      source.current.onended = null;
      source.current.stop();
      source.current = undefined;
      offset.current += audio.currentTime - startedAt.current;
    };
    if (!playback.playing) return stop();
    stop();
    if (offset.current >= buffer.duration) offset.current = 0;
    const node = audio.createBufferSource();
    node.buffer = buffer;
    node.connect(audio.destination);
    node.onended = () => (source.current = undefined);
    startedAt.current = audio.currentTime;
    node.start(0, offset.current);
    source.current = node;
    setBlocked(audio.state === "suspended");
    return stop;
  }, [buffer, playback.playing, playback.rev]);

  return (
    <div className="relative flex flex-col items-center">
      <span className={cn("text-8xl", playback.playing && "animate-pulse")}>🔊</span>
      <span className="text-xl opacity-70">{buffer ? "Played backwards" : "Loading…"}</span>
      {blocked && (
        <button
          type="button"
          className="absolute inset-0 m-auto h-fit w-fit rounded-lg bg-black/70 px-6 py-4 text-xl text-white"
          onClick={() => void ctx.current?.resume().then(() => setBlocked(false))}
        >
          Click once to allow sound
        </button>
      )}
    </div>
  );
}
