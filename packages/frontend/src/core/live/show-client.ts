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

/** Without any message for this long, the socket is probed with a ping… */
const PROBE_AFTER_MS = 12_000;
/** …and replaced if still silent this long (half-open sockets look open forever). */
const DEAD_AFTER_MS = 20_000;
/** After a user action (or waking up), the server must answer within this time. */
const REPLY_WITHIN_MS = 3000;
/** Events sent by the client itself, not by a tap of the user. */
const BACKGROUND_EVENTS: ReadonlySet<ClientEvent> = new Set(["hello", "time:ping"]);

/** One WebSocket to the backend. Reconnects with backoff and re-sends `hello` each time. */
export class ShowClient {
  private ws?: WebSocket;
  private snapshot: ShowSnapshot = { status: "connecting" };
  private readonly listeners = new Set<() => void>();
  private stopped = true;
  private retries = 0;
  private retryTimer?: number;
  private errorTimer?: number;
  private replyTimer?: number;
  private watchdog?: number;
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
    this.watchdog = window.setInterval(this.checkAlive, 4000);
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    document.removeEventListener("visibilitychange", this.onWake);
    removeEventListener("online", this.onWake);
    this.clock.stop();
    clearTimeout(this.retryTimer);
    clearTimeout(this.replyTimer);
    clearInterval(this.watchdog);
    this.ws?.close();
    this.ws = undefined;
  }

  /** Re-sends `hello`, e.g. after the host entered a PIN. */
  hello(): void {
    this.send("hello", this.getHello());
  }

  /**
   * Sends if connected; false if not (the user is told). A user action on an open socket
   * must get an answer soon, else the socket was dead: it is replaced and the user told.
   */
  send = <E extends ClientEvent>(event: E, data: ClientData<E>): boolean => {
    const background = BACKGROUND_EVENTS.has(event);
    if (this.ws?.readyState !== WebSocket.OPEN) {
      if (!background) this.flashError("Not connected: that didn't go through. Reconnecting…");
      return false;
    }
    this.ws.send(JSON.stringify({ event, data }));
    if (!background) this.expectReply("Connection lost: your last tap may not have arrived. Please try again.");
    return true;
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
    this.hello(); // the server answers with the state
    this.clock.start(); // the phone may have slept: its clock offset is stale
    this.expectReply();
  };

  /** Replaces the socket (and shows `error`, if given) unless a message arrives within REPLY_WITHIN_MS. */
  private expectReply(error?: string): void {
    const sentAt = Date.now();
    clearTimeout(this.replyTimer);
    this.replyTimer = window.setTimeout(() => {
      if (this.stopped || this.lastMessageAt >= sentAt || this.ws?.readyState !== WebSocket.OPEN) return;
      if (error) this.flashError(error);
      this.reconnectNow();
    }, REPLY_WITHIN_MS);
  }

  /**
   * A half-open socket (Wi-Fi roaming, laptop Wi-Fi blip) stays "open" without a close event.
   * The clock pings every 15 s and the server answers each: silence means a dead socket.
   */
  private checkAlive = (): void => {
    if (this.stopped || this.ws?.readyState !== WebSocket.OPEN) return;
    const silent = Date.now() - this.lastMessageAt;
    if (silent > DEAD_AFTER_MS) this.reconnectNow();
    else if (silent > PROBE_AFTER_MS) this.send("time:ping", { t0: performance.timeOrigin + performance.now() });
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
      this.lastMessageAt = Date.now();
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
        this.flashError(msg.data.message);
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

  private flashError(error: string): void {
    clearTimeout(this.errorTimer);
    this.update({ error });
    this.errorTimer = window.setTimeout(() => this.update({ error: undefined }), 4000);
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
