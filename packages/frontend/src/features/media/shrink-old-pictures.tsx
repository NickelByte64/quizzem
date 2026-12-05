import { useEffect, useState, type JSX } from "react";
import { api, uploadFile } from "@/core/api/api";
import { mediaUrl } from "@/core/api/media";
import { Button } from "@/core/ui/button";
import { shrinkImage } from "./shrink-image";

interface LargeImage {
  id: string;
  mime: string;
  size: number;
  name?: string;
}

const mb = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;

/**
 * Pictures uploaded before uploads were shrunk in the browser are still full size. This shrinks them the same
 * way, one by one, and swaps each in under the same id (questions, shows and the running match keep working).
 * Shows nothing when there are none.
 */
export function ShrinkOldPictures(): JSX.Element | null {
  const [images, setImages] = useState<LargeImage[]>();
  const [progress, setProgress] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<LargeImage[]>("GET", "/media/large-images").then(setImages, () => setImages([]));
  }, []);

  if (!images?.length && !progress) return null;

  async function shrinkAll(list: LargeImage[]) {
    setBusy(true);
    let saved = 0;
    const left: LargeImage[] = [];
    for (const [i, image] of list.entries()) {
      setProgress(`Shrinking picture ${i + 1} of ${list.length}…`);
      try {
        const blob = await (await fetch(mediaUrl({ id: image.id, kind: "image" }))).blob();
        const original = new File([blob], image.name ?? `picture.${image.mime.split("/")[1]}`, { type: image.mime });
        const small = await shrinkImage(original);
        if (small === original) {
          left.push(image); // e.g. a PNG in a browser that can't write WebP
          continue;
        }
        await uploadFile(`/media/${image.id}?name=${encodeURIComponent(small.name)}`, small, "PUT");
        saved += image.size - small.size;
      } catch {
        left.push(image);
      }
    }
    setImages(left);
    setProgress(`Saved ${mb(saved)}.${left.length ? ` ${left.length} could not be made smaller here.` : ""}`);
    setBusy(false);
  }

  const total = images?.reduce((sum, image) => sum + image.size, 0) ?? 0;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed p-3 text-sm">
      {!!images?.length && (
        <span className="flex-1">
          {images.length} {images.length === 1 ? "picture is" : "pictures are"} still full size ({mb(total)}), uploaded before pictures were made smaller. Every
          phone loads them during a show.
        </span>
      )}
      {progress && <span className={images?.length ? "w-full opacity-70" : "flex-1"}>{progress}</span>}
      {!!images?.length && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void shrinkAll(images)}>
          {busy ? "Shrinking…" : "Make them smaller"}
        </Button>
      )}
    </div>
  );
}
