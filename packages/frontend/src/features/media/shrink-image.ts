/** Longest side of uploaded pictures: sharp on a Full HD TV, and a few hundred KB instead of megabytes on every phone. */
export const MAX_IMAGE_SIDE = 1920;
/** Smaller files are kept as they are (even if bigger in pixels: then shrinking hardly saves anything). */
const KEEP_BELOW_BYTES = 400_000;

/**
 * A phone photo is often 4000 px and 5 MB; at question start every phone loads it at once over the same Wi-Fi.
 * So pictures are scaled down in the browser before the upload (no image library on the server, which must stay
 * free of native modules for the one-file app). GIFs (animation) and SVGs (vector) stay as they are, and so does
 * anything that would not get smaller.
 */
export async function shrinkImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < KEEP_BELOW_BYTES) return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file; // the browser can't decode it: upload the original
  }
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  // WebP keeps transparency and is small. Browsers that can't encode it (Safari) return PNG instead:
  // then JPEG for photos, and the original for PNGs (which may be transparent).
  let blob = await toBlob(canvas, "image/webp");
  if (blob?.type !== "image/webp") blob = file.type === "image/jpeg" ? await toBlob(canvas, "image/jpeg") : null;
  if (!blob || blob.size >= file.size) return file;
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + `.${ext}`, { type: blob.type });
}

const toBlob = (canvas: HTMLCanvasElement, type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
