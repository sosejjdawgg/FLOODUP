// Local-only persistence (process data never leaves the device unless the user asks Claude).

import { eap } from "./irt";
import type { Observation } from "./types";

const KEY = "aether-iq:v2";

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

export interface Store {
  pulses: PulseEntry[];
  snapshots: Snapshot[];
  settings: { sound: boolean; haptics: boolean; apiKey: string; reducedMotion: boolean };
}

const DEFAULT: Store = { pulses: [], snapshots: [], settings: { sound: true, haptics: true, apiKey: "", reducedMotion: false } };

export function load(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULT);
    const parsed = JSON.parse(raw) as Partial<Store>;
    return { ...structuredClone(DEFAULT), ...parsed, settings: { ...DEFAULT.settings, ...parsed.settings } };
  } catch {
    return structuredClone(DEFAULT);
  }
}

export function save(store: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable (private mode) — the app still works for this visit */
  }
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function streak(pulses: PulseEntry[]): number {
  const days = new Set(pulses.map((p) => p.date));
  let n = 0;
  const d = new Date();
  if (!days.has(today())) d.setDate(d.getDate() - 1);
  for (;;) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!days.has(k)) return n;
    n++;
    d.setDate(d.getDate() - 1);
  }
}

/**
 * Long-term estimate: precision-weighted average of daily pulses (and full tests),
 * with older days decaying so the estimate can follow genuine change.
 */
export function longTerm(store: Store): { theta: number; se: number; n: number } | null {
  const now = Date.now();
  const points = [
    ...store.pulses.map((p) => ({ date: p.date, theta: p.theta, se: p.se })),
    ...store.snapshots.map((s) => ({ date: s.date, theta: (s.iq - 100) / 15, se: (s.ciHigh - s.ciLow) / (2 * 1.96 * 15) })),
  ];
  if (!points.length) return null;
  let wsum = 0, tsum = 0;
  for (const p of points) {
    const ageDays = (now - new Date(p.date).getTime()) / 86400000;
    const w = Math.exp(-ageDays / 45) / Math.max(0.05, p.se * p.se);
    wsum += w;
    tsum += w * p.theta;
  }
  return { theta: tsum / wsum, se: Math.sqrt(1 / wsum), n: points.length };
}

export function pulseEstimate(obs: Observation[], prior: number) {
  return eap(obs, prior, 1);
}
