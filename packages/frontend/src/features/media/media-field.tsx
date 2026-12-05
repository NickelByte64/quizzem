import type { MediaRef } from "@quizzem/shared";
import { use, useState } from "react";
import { mediaUrl } from "@/core/api/media";
import { uploadFile } from "@/core/api/api";
import { UploadPathContext } from "@/core/ui/upload-context";
import { shrinkImage } from "./shrink-image";

/** Attach an image, audio or video file to a question. */
export function MediaField({ value, onChange }: { value?: MediaRef; onChange: (media: MediaRef | undefined) => void }) {
  const uploadPath = use(UploadPathContext);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function upload(original: File) {
    setBusy(true);
    setError(undefined);
    try {
      const file = await shrinkImage(original);
      onChange(await uploadFile<MediaRef>(`${uploadPath}?name=${encodeURIComponent(file.name)}`, file));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {value && (
        <>
          {value.kind === "image" && <img src={mediaUrl(value)} alt="" className="h-12 rounded object-contain" />}
          {value.kind === "audio" && <audio src={mediaUrl(value)} controls className="h-8" />}
          {value.kind === "video" && <video src={mediaUrl(value)} controls className="h-24 rounded" />}
          <span className="opacity-70">{value.name}</span>
          <button type="button" className="text-destructive underline" onClick={() => onChange(undefined)}>
            Remove
          </button>
        </>
      )}
      <label className="cursor-pointer rounded border px-2 py-1 hover:bg-muted">
        {busy ? "Uploading…" : value ? "Replace media" : "+ Image / audio / video"}
        <input
          type="file"
          accept="image/*,audio/*,video/*"
          className="hidden"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void upload(file);
          }}
        />
      </label>
      {error && <span className="text-destructive">{error}</span>}
    </div>
  );
}
