// Daily activity log: powers the training calendar and the "revise first?" nudge.

import { dayKey, today, type DayLog, type Profile } from "./storage";

export const EMPTY_DAY: DayLog = { xp: 0, studyXp: 0, words: 0, lessons: 0, tests: 0, pulses: 0, practice: 0 };

export function logToday(p: Profile, patch: Partial<DayLog>, date = today()): Profile {
  const cur = { ...EMPTY_DAY, ...p.activity[date] };
  for (const [k, v] of Object.entries(patch) as [keyof DayLog, number][]) cur[k] += v;
  return { ...p, activity: { ...p.activity, [date]: cur } };
}

export const studied = (d?: DayLog) => !!d && d.words + d.lessons > 0;
export const trained = (d?: DayLog) => !!d && d.words + d.lessons + d.tests + d.pulses + d.practice > 0;

/** Did the player use the Study Hall in the last `days` days (today included)? */
export function recentStudy(p: Profile, days = 3): boolean {
  const d = new Date();
  for (let i = 0; i < days; i++) {
    if (studied(p.activity[dayKey(d)])) return true;
    d.setDate(d.getDate() - 1);
  }
  return false;
}

/** Consecutive days with any training, counting back from today (or yesterday). */
export function trainingStreak(p: Profile): number {
  const d = new Date();
  if (!trained(p.activity[dayKey(d)])) d.setDate(d.getDate() - 1);
  let n = 0;
  while (trained(p.activity[dayKey(d)])) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function bestStreak(p: Profile): number {
  const days = Object.keys(p.activity).filter((k) => trained(p.activity[k])).sort();
  let best = 0, run = 0, prev: number | null = null;
  for (const k of days) {
    const t = new Date(k + "T12:00:00").getTime();
    run = prev !== null && Math.round((t - prev) / 86400000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

export function monthTotals(p: Profile, year: number, month: number) {
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}-`;
  const tot = { ...EMPTY_DAY, days: 0, studyDays: 0 };
  for (const [k, d] of Object.entries(p.activity)) {
    if (!k.startsWith(prefix)) continue;
    for (const f of Object.keys(EMPTY_DAY) as (keyof DayLog)[]) tot[f] += d[f];
    if (trained(d)) tot.days++;
    if (studied(d)) tot.studyDays++;
  }
  return tot;
}

export function lastDays(p: Profile, n: number) {
  const out: { key: string; label: string; log: DayLog }[] = [];
  const d = new Date();
  d.setDate(d.getDate() - (n - 1));
  for (let i = 0; i < n; i++) {
    const key = dayKey(d);
    out.push({ key, label: "SMTWTFS"[d.getDay()], log: { ...EMPTY_DAY, ...p.activity[key] } });
    d.setDate(d.getDate() + 1);
  }
  return out;
}
