import type { MediaRef, Playback } from "@quizzem/shared";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/ui/utils";
import { type MediaAction, mediaUrl } from "@/features/games/helpers";

/**
 * A question's media per slot:
 * - Screen: shows images and video, plays audio/video as the host says
 * - Host: small preview + play/pause/restart
 * - Player: images only (sound and video come from the screen)
 */
export function QuestionMedia({
  media,
  slot,
  playback,
  onAction,
}: {
  media: MediaRef;
  slot: "Host" | "Screen" | "Player";
  playback: Playback;
  onAction?: (action: MediaAction) => void;
}) {
  if (slot === "Screen") return <ScreenMedia media={media} playback={playback} />;
  if (slot === "Player") {
    return media.kind === "image" ? (
      <img src={mediaUrl(media)} alt="" className="max-h-48 rounded object-contain" />
    ) : (
      <p className="text-sm opacity-70">{media.kind === "audio" ? "🔊 Listen" : "🎬 Watch the screen"}</p>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {media.kind === "image" ? (
        <img src={mediaUrl(media)} alt="" className="max-h-32 rounded object-contain" />
      ) : (
        <>
          <span className="text-sm">
            {media.kind === "audio" ? "🔊" : "🎬"} {media.name ?? media.kind} · {playback.playing ? "playing" : "paused"} on the screen
          </span>
          <Button size="sm" onClick={() => onAction?.(playback.playing ? "pause" : "play")}>
            {playback.playing ? "Pause" : "Play"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => onAction?.("restart")}>
            Restart
          </Button>
        </>
      )}
    </div>
  );
}

function ScreenMedia({ media, playback }: { media: MediaRef; playback: Playback }) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  // Browsers block sound until someone clicked the page once.
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (playback.playing) {
      el.play().then(
        () => setBlocked(false),
        (err: Error) => setBlocked(err.name === "NotAllowedError"),
      );
    } else {
      el.pause();
    }
  }, [playback.playing, playback.rev]);

  useEffect(() => {
    if (ref.current && playback.rev > 0) ref.current.currentTime = 0;
  }, [playback.rev]);

  // Snippets reveal: stop after `stopAt` seconds.
  useEffect(() => {
    const el = ref.current;
    const stopAt = playback.stopAt;
    if (!el || !stopAt) return;
    const check = () => el.currentTime >= stopAt && el.pause();
    el.addEventListener("timeupdate", check);
    return () => el.removeEventListener("timeupdate", check);
  }, [playback.stopAt, playback.rev]);

  if (media.kind === "image") {
    return <img src={mediaUrl(media)} alt="" className="max-h-[50vh] max-w-full rounded-lg object-contain shadow-lg" />;
  }
  return (
    <div className="relative flex flex-col items-center">
      {media.kind === "video" ? (
        <video ref={ref} src={mediaUrl(media)} preload="auto" playsInline className="max-h-[55vh] max-w-full rounded-lg shadow-lg" />
      ) : (
        <>
          <audio ref={ref} src={mediaUrl(media)} preload="auto" />
          <span className={cn("text-8xl", playback.playing && "animate-pulse")}>🔊</span>
        </>
      )}
      {blocked && (
        <button
          type="button"
          className="absolute inset-0 m-auto h-fit w-fit rounded-lg bg-black/70 px-6 py-4 text-xl text-white"
          onClick={() => void ref.current?.play().then(() => setBlocked(false))}
        >
          Click once to allow sound
        </button>
      )}
    </div>
  );
}
