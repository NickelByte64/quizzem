/** Show sounds, synthesized with Web Audio: no files to ship or load. Played by the screen only. */

let ctx: AudioContext | undefined;
const listeners = new Set<() => void>();

function audio(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    ctx.onstatechange = () => listeners.forEach((l) => l());
  }
  return ctx;
}

/** Browsers keep audio suspended until the page was clicked once. */
export const sound = {
  get blocked(): boolean {
    return audio().state !== "running";
  },
  enable: (): Promise<void> => audio().resume(),
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

/** One note: frequency in Hz, start offset and length in seconds. */
function tone(freq: number, at: number, length: number, type: OscillatorType = "sine", volume = 0.25): void {
  const ac = audio();
  if (ac.state !== "running") return;
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

export const sounds = {
  /** Someone buzzed first. */
  buzz: () => {
    tone(220, 0, 0.35, "square", 0.18);
    tone(330, 0, 0.35, "square", 0.12);
  },
  wrong: () => {
    tone(196, 0, 0.25, "sawtooth", 0.15);
    tone(147, 0.22, 0.45, "sawtooth", 0.15);
  },
  /** A round was won. */
  round: () => {
    tone(659, 0, 0.15);
    tone(988, 0.12, 0.35);
  },
  /** Countdown, last seconds. */
  tick: () => tone(1200, 0, 0.06, "square", 0.08),
  timeUp: () => tone(440, 0, 0.6, "triangle", 0.3),
  /** A team has match point. */
  matchPoint: () => [784, 0, 784, 1047].forEach((f, i) => f && tone(f, i * 0.14, 0.25, "square", 0.12)),
  /** A game was won. */
  game: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.4, "triangle")),
  /** The match is decided / over. */
  fanfare: () => {
    const notes = [523, 523, 523, 659, 784, 659, 784, 1047];
    const times = [0, 0.15, 0.3, 0.45, 0.75, 0.95, 1.1, 1.3];
    notes.forEach((f, i) => tone(f, times[i], i === notes.length - 1 ? 1.2 : 0.3, "triangle", 0.3));
  },
};
