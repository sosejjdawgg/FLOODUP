// Synthesised sound + haptics. Everything is generated with WebAudio, so there are no asset files.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const settings = { sound: true, haptics: true };

export function configureFeedback(s: { sound: boolean; haptics: boolean }) {
  settings.sound = s.sound;
  settings.haptics = s.haptics;
}

function audio() {
  if (!settings.sound) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; delay?: number; gain?: number; slide?: number } = {}) {
  const ac = audio();
  if (!ac || !master) return;
  const t0 = ac.currentTime + (opts.delay ?? 0);
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.slide) osc.frequency.exponentialRampToValueAtTime(freq * opts.slide, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.6, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function buzz(pattern: number | number[]) {
  if (settings.haptics && "vibrate" in navigator) navigator.vibrate(pattern);
}

// Pentatonic scale keeps every combination of sounds pleasant.
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760];

export const fx = {
  tap() {
    tone(880, 0.06, { type: "triangle", gain: 0.35 });
    buzz(6);
  },
  select() {
    tone(659.25, 0.08, { type: "triangle", gain: 0.45 });
    tone(987.77, 0.1, { type: "sine", delay: 0.04, gain: 0.3 });
    buzz(10);
  },
  place() {
    tone(220, 0.12, { type: "sine", gain: 0.7, slide: 0.6 });
    tone(440, 0.05, { type: "triangle", gain: 0.2 });
    buzz(14);
  },
  remove() {
    tone(500, 0.12, { type: "sine", gain: 0.35, slide: 0.5 });
    buzz(8);
  },
  tick() {
    tone(1400, 0.025, { type: "square", gain: 0.12 });
    buzz(4);
  },
  lock() {
    tone(523.25, 0.09, { type: "triangle" });
    tone(783.99, 0.14, { type: "triangle", delay: 0.07 });
    buzz([12, 30, 18]);
  },
  note(i: number) {
    tone(PENTA[i % PENTA.length], 0.28, { type: "sine", gain: 0.5 });
    tone(PENTA[i % PENTA.length] * 2, 0.18, { type: "triangle", gain: 0.12 });
    buzz(12);
  },
  success() {
    [0, 2, 4, 5].forEach((n, i) => tone(PENTA[n], 0.18, { type: "triangle", delay: i * 0.08, gain: 0.45 }));
    buzz([10, 40, 10, 40, 30]);
  },
  miss() {
    tone(392, 0.16, { type: "triangle", gain: 0.35 });
    tone(330, 0.22, { type: "triangle", delay: 0.12, gain: 0.3 });
    buzz(30);
  },
  whoosh() {
    tone(300, 0.25, { type: "sine", gain: 0.18, slide: 3 });
  },
  fanfare() {
    [0, 2, 4, 7, 9].forEach((n, i) => tone(PENTA[n % PENTA.length] * (n >= 7 ? 1 : 1), 0.22, { type: "triangle", delay: i * 0.1, gain: 0.5 }));
    tone(PENTA[5] * 2, 0.6, { type: "sine", delay: 0.55, gain: 0.35 });
    buzz([20, 60, 20, 60, 60]);
  },
  clunk() {
    tone(140, 0.25, { type: "sine", gain: 0.8, slide: 0.5 });
    buzz(25);
  },
};
