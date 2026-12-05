import { hostPin } from "@/core/api/host-pin";

/** REST error with the server's message; `status` 401 = wrong PIN, 429 = too many wrong PINs (locked out for a while). */
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Show the PIN form (wrong or missing PIN, or locked out). */
export const needsPin = (error: ApiError | undefined): boolean => error?.status === 401 || error?.status === 429;

/** What the PIN form should say: the lockout message, or nothing for a plain wrong PIN. */
export const pinMessage = (error: ApiError | undefined) => (error?.status === 429 ? error.message : undefined);

/** Host REST call (`/api/…`) with a JSON body, sends the PIN. */
export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await request(method, path, body !== undefined ? JSON.stringify(body) : undefined, body !== undefined ? "application/json" : undefined);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Sends a file as the raw request body (uploads, show import; PUT replaces a picture). */
export async function uploadFile<T>(path: string, file: File, method: "POST" | "PUT" = "POST"): Promise<T> {
  const res = await request(method, path, file, file.type || "application/octet-stream");
  return (await res.json()) as T;
}

/** Downloads a host-only file (needs the PIN header, so no plain link). */
export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const res = await request("GET", path);
  const name = /filename="?([^";]+)"?/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function request(method: string, path: string, body?: BodyInit, contentType?: string): Promise<Response> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { "x-host-pin": hostPin() ?? "", ...(contentType ? { "content-type": contentType } : {}) },
    body,
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    const message = Array.isArray(data.message) ? data.message.join(", ") : data.message;
    throw new ApiError(res.status, message ?? `Request failed (${res.status}).`);
  }
  return res;
}
