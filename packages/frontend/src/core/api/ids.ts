/** New library id (question, task). Created in the browser so autosave stays idempotent. randomUUID needs a secure context (not plain-HTTP LAN). */
export function newId(): string {
  if (globalThis.isSecureContext) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
