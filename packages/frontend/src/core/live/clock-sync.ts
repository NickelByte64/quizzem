const KEEP_SAMPLES = 8;
const BURST = 5;
const BURST_GAP_MS = 200;
const INTERVAL_MS = 15_000;
/**
 * Samples older than this are dropped. A phone's monotonic clock usually stops while it sleeps, so after a lock/unlock
 * old samples are wrong by about the sleep time (and with their low round trip they would keep winning).
 */
const MAX_SAMPLE_AGE_MS = 60_000;

/** Monotonic wall-clock-like time (not affected by the phone changing its clock). */
const now = () => performance.timeOrigin + performance.now();

/**
 * Estimates `server clock - local clock` NTP-style: ping, server stamps its time, pong.
 * Assumes the server stamped halfway through the round trip, so the sample with the
 * shortest round trip is the most accurate one.
 */
export class ClockSync {
  private readonly ping: (t0: number) => void;
  /** `at`: Date.now() of the pong (wall clock: keeps running while the phone sleeps). */
  private samples: { rtt: number; offset: number; at: number }[] = [];
  private offset?: number;
  private timers: number[] = [];

  constructor(ping: (t0: number) => void) {
    this.ping = ping;
  }

  /**
   * Fresh samples: a burst of pings now, then one every 15 s. Call on every (re)connect and when the page is visible again.
   * The last offset stays usable until the first new pong.
   */
  start(): void {
    this.stop();
    this.samples = [];
    for (let i = 0; i < BURST; i++) this.timers.push(window.setTimeout(() => this.ping(now()), i * BURST_GAP_MS));
    this.timers.push(window.setInterval(() => this.ping(now()), INTERVAL_MS));
  }

  stop(): void {
    // clearTimeout also clears intervals.
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  onPong(t0: number, server: number): void {
    const rtt = now() - t0;
    const at = Date.now();
    this.samples = [...this.samples.filter((s) => at - s.at < MAX_SAMPLE_AGE_MS), { rtt, offset: server - (t0 + rtt / 2), at }].slice(-KEEP_SAMPLES);
    this.offset = this.samples.reduce((best, s) => (s.rtt < best.rtt ? s : best)).offset;
  }

  /** Server time of a `performance.now()`-style timestamp (e.g. `event.timeStamp`); undefined until synced. */
  toServerTime(perfTime = performance.now()): number | undefined {
    return this.offset === undefined ? undefined : Math.round(performance.timeOrigin + perfTime + this.offset);
  }
}
