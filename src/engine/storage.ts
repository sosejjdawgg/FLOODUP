// Local-only persistence (process data never leaves the device unless the user asks Claude).
// Three player slots, each with its own history, XP and learning progress.

import { eap } from "./irt";
import type { Observation } from "./types";
import type { Usage } from "./access";

const KEY = "aether-iq:v3";
const LEGACY_KEY = "aether-iq:v2";
export const SLOTS = 3;

export interface PulseEntry {
  date: string; // YYYY-MM-DD
  theta: number;
  se: number;
  correct: number;
  total: number;
}

export interface Snapshot {
  date: string;
  mode: string;
  iq: number;
  ciLow: number;
  ciHigh: number;
}

/** What a player did on one calendar day. */
export interface DayLog {
  xp: number;
  studyXp: number;
  words: number;
  lessons: number;
  tests: number;
  pulses: number;
  practice: number;
}

export interface Profile {
  id: string;
  name: string;
  hue: number;
  createdAt: string;
  xp: number;
  pulses: PulseEntry[];
  snapshots: Snapshot[];
  words: Record<string, number>; // word id → times completed
  lessons: Record<string, number>; // lesson id → best stars (0..3)
  stats: { tests: number; practiceCorrect: number; gamesPlayed: number };
  activity: Record<string, DayLog>; // YYYY-MM-DD → log
}

export interface DevSettings {
  enabled: boolean;
  revealAnswers: boolean;
  debugOverlay: boolean;
  noDeadline: boolean;
  skipIntro: boolean;
  testLength: number; // 0 = normal plan length
}

export interface Settings {
  sound: boolean;
  haptics: boolean;
  apiKey: string;
  reducedMotion: boolean;
}

export interface Pass {
  active: boolean;
  since?: string;
  code?: string;
}

export interface Store {
  profiles: (Profile | null)[];
  active: number | null;
  settings: Settings;
  dev: DevSettings;
  pass: Pass; // University Pass: per device, unlocks every limit forever
  usage: Usage; // free-plan usage timestamps, per device
}

export const DEFAULT_DEV: DevSettings = { enabled: false, revealAnswers: false, debugOverlay: false, noDeadline: false, skipIntro: false, testLength: 0 };
const DEFAULT: Store = {
  profiles: [null, null, null],
  active: null,
  settings: { sound: true, haptics: true, apiKey: "", reducedMotion: false },
  dev: DEFAULT_DEV,
  pass: { active: false },
  usage: {},
};

export function newProfile(name: string, hue: number): Profile {
  return {
    id: Math.random().toString(36).slice(2, 10),
    name,
    hue,
    createdAt: today(),
    xp: 0,
    pulses: [],
    snapshots: [],
    words: {},
    lessons: {},
    stats: { tests: 0, practiceCorrect: 0, gamesPlayed: 0 },
    activity: {},
  };
}

function fresh(): Store {
  return structuredClone(DEFAULT);
}

export function load(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Store>;
      const profiles = (parsed.profiles ?? []).slice(0, SLOTS);
      while (profiles.length < SLOTS) profiles.push(null);
      return {
        profiles: profiles.map((p) => (p ? { ...newProfile(p.name, p.hue), ...p, stats: { ...newProfile("", 0).stats, ...p.stats } } : null)),
        active: parsed.active ?? null,
        settings: { ...DEFAULT.settings, ...parsed.settings },
        dev: { ...DEFAULT_DEV, ...parsed.dev },
        pass: { active: false, ...parsed.pass },
        usage: parsed.usage ?? {},
      };
    }
    // Carry history from the single-player v2 format into slot 1.
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const old = JSON.parse(legacy) as { pulses?: PulseEntry[]; snapshots?: Snapshot[]; settings?: Partial<Settings> };
      const store = fresh();
      store.settings = { ...store.settings, ...old.settings };
      if (old.pulses?.length || old.snapshots?.length) {
        const p = newProfile("Player 1", 235);
        p.pulses = old.pulses ?? [];
        p.snapshots = old.snapshots ?? [];
        p.xp = p.pulses.length * 40 + p.snapshots.length * 100;
        store.profiles[0] = p;
      }
      return store;
    }
  } catch {
    /* corrupted storage — start fresh */
  }
  return fresh();
}

export function save(store: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable (private mode) — the app still works for this visit */
  }
}

export function wipe() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* ignore */
  }
}

export function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function today() {
  return dayKey(new Date());
}

export function streak(pulses: PulseEntry[]): number {
  const days = new Set(pulses.map((p) => p.date));
  let n = 0;
  const d = new Date();
  if (!days.has(today())) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/**
 * Long-term estimate: precision-weighted average of daily pulses (and full tests),
 * with older days decaying so the estimate can follow genuine change.
 */
export function longTerm(p: Pick<Profile, "pulses" | "snapshots">): { theta: number; se: number; n: number } | null {
  const now = Date.now();
  const points = [
    ...p.pulses.map((x) => ({ date: x.date, theta: x.theta, se: x.se })),
    ...p.snapshots.map((s) => ({ date: s.date, theta: (s.iq - 100) / 15, se: (s.ciHigh - s.ciLow) / (2 * 1.96 * 15) })),
  ];
  if (!points.length) return null;
  let wsum = 0, tsum = 0;
  for (const x of points) {
    const ageDays = (now - new Date(x.date).getTime()) / 86400000;
    const w = Math.exp(-ageDays / 45) / Math.max(0.05, x.se * x.se);
    wsum += w;
    tsum += w * x.theta;
  }
  return { theta: tsum / wsum, se: Math.sqrt(1 / wsum), n: points.length };
}

export function pulseEstimate(obs: Observation[], prior: number) {
  return eap(obs, prior, 1);
}
