import { storage } from "@/core/live/show-client";

const PIN_KEY = "quizzem.hostPin";

/** `/host?pin=…` stores the PIN and removes it from the address bar. */
export function hostPin(): string | undefined {
  const fromUrl = new URLSearchParams(location.search).get("pin");
  if (fromUrl) {
    storage.set(PIN_KEY, fromUrl);
    history.replaceState(null, "", location.pathname);
  }
  return storage.get(PIN_KEY);
}

export function setHostPin(pin: string): void {
  storage.set(PIN_KEY, pin);
}
