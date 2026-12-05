import type { ClientData, ClientEvent, Me, ServerMessage, ShowState } from "@quizzem/shared";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ClockSync } from "@/core/live/clock-sync";

export type ConnectionStatus = "connecting" | "open" | "closed";

export interface ShowSnapshot {
  status: ConnectionStatus;
  state?: ShowState;
  me?: Me;
  /** Last rejected command, cleared after a few seconds. */
  error?: string;
}

type Hello = () => ClientData<"hello">;

/** One WebSocket to the backend. Reconnects with backoff and re-sends `hello` each time. */
export class ShowClient {
  private ws?: WebSocket;
  private snapshot: ShowSnapshot = { status: "connecting" };
  private readonly listeners = new Set<() => void>();
  private stopped = true;
  private retries = 0;
  private retryTimer?: number;
  private errorTimer?: number;
  private wakeTimer?: number;
  private lastMessageAt = 0;

  private readonly getHello: Hello;
  /** Server clock estimate, used to timestamp buzzes. */
  readonly clock = new ClockSync((t0) => this.send("time:ping", { t0 }));

  constructor(getHello: Hello) {
    this.getHello = getHello;
  }

  start(): void {
    this.stopped = false;
    document.addEventListener("visibilitychange", this.onWake);
    addEventListener("online", this.onWake);
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    document.removeEventListener("visibilitychange", this.onWake);
    removeEventListener("online", this.onWake);
    this.clock.stop();
    clearTimeout(this.retryTimer);
    clearTimeout(this.wakeTimer);
    this.ws?.close();
    this.ws = undefined;
  }

  /** Re-sends `hello`, e.g. after the host entered a PIN. */
  hello(): void {
    this.send("hello", this.getHello());
  }

  send = <E extends ClientEvent>(event: E, data: ClientData<E>): void => {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ event, data }));
  };

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): ShowSnapshot => this.snapshot;

  /**
   * Phones freeze background tabs and drop Wi-Fi: when the tab is back or the network returns,
   * reconnect at once instead of waiting for the backoff. An open but silent socket is replaced.
   */
  private onWake = (): void => {
    if (this.stopped || document.visibilityState === "hidden") return;
    if (this.ws?.readyState !== WebSocket.OPEN) return this.reconnectNow();
    const sentAt = Date.now();
    this.hello(); // the server answers with the state
    clearTimeout(this.wakeTimer);
    this.wakeTimer = window.setTimeout(() => {
      if (this.lastMessageAt < sentAt) this.reconnectNow();
    }, 3000);
  };

  private reconnectNow(): void {
    const old = this.ws;
    this.ws = undefined;
    old?.close();
    clearTimeout(this.retryTimer);
    this.retries = 0;
    this.clock.stop();
    this.connect();
  }

  private connect(): void {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${location.host}/ws`);
    this.ws = ws;
    this.update({ status: "connecting" });

    ws.onopen = () => {
      this.retries = 0;
      this.update({ status: "open" });
      this.hello();
      this.clock.start();
    };
    ws.onmessage = (e: MessageEvent<string>) => {
      this.lastMessageAt = Date.now();
      const msg = JSON.parse(e.data) as ServerMessage;
      if (msg.event === "time:pong") {
        this.clock.onPong(msg.data.t0, msg.data.server);
      } else if (msg.event === "state") {
        this.update({ state: msg.data.state, me: msg.data.me });
      } else {
        clearTimeout(this.errorTimer);
        this.update({ error: msg.data.message });
        this.errorTimer = window.setTimeout(() => this.update({ error: undefined }), 4000);
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws || this.stopped) return;
      this.clock.stop();
      this.update({ status: "closed" });
      const delay = Math.min(500 * 2 ** this.retries++, 5000);
      this.retryTimer = window.setTimeout(() => this.connect(), delay);
    };
  }

  private update(patch: Partial<ShowSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }
}

/** Connects for the lifetime of the component. `getHello` is read on every (re)connect. */
export function useShow(getHello: Hello) {
  const [client] = useState(() => new ShowClient(getHello));
  useEffect(() => {
    client.start();
    return () => client.stop();
  }, [client]);
  const snapshot = useSyncExternalStore(client.subscribe, client.getSnapshot);
  return { ...snapshot, send: client.send, client };
}

export const storage = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key) ?? undefined;
    } catch {
      return undefined;
    }
  },
  set: (key: string, value: string | undefined) => {
    try {
      if (value === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // Private mode: works until reload.
    }
  },
};
