// Free plan allowances and the one-off University Pass. Usage is counted per device,
// so extra player slots don't multiply the free allowance.

export type UsageKind = "full" | "quick" | "pulseReplay" | "lesson" | "word" | "practice";

export interface Allowance {
  limit: number;
  per: "day" | "week";
  label: string;
}

/** Generous enough to genuinely use the app every day for free. */
export const FREE: Record<UsageKind, Allowance> = {
  full: { limit: 1, per: "week", label: "full assessment" },
  quick: { limit: 1, per: "day", label: "quick estimate" },
  pulseReplay: { limit: 0, per: "day", label: "pulse replay" },
  lesson: { limit: 3, per: "day", label: "lessons" },
  word: { limit: 20, per: "day", label: "word games" },
  practice: { limit: 1, per: "day", label: "practice set" },
};

export type Usage = Partial<Record<UsageKind, number[]>>; // timestamps (ms)

const WEEK = 7 * 86400000;

function windowStart(per: "day" | "week", now: number) {
  if (per === "week") return now - WEEK;
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export interface Gate {
  ok: boolean;
  unlimited: boolean;
  left: number;
  limit: number;
  /** When the next free use becomes available (ms), if currently used up. */
  nextAt: number | null;
}

export function gate(kind: UsageKind, usage: Usage, premium: boolean, now = Date.now()): Gate {
  const a = FREE[kind];
  if (premium) return { ok: true, unlimited: true, left: Infinity, limit: Infinity, nextAt: null };
  const start = windowStart(a.per, now);
  const used = (usage[kind] ?? []).filter((t) => t >= start).sort((x, y) => x - y);
  const left = Math.max(0, a.limit - used.length);
  let nextAt: number | null = null;
  if (left === 0) {
    if (a.per === "week" && used.length) nextAt = used[used.length - a.limit] + WEEK;
    else {
      const d = new Date(now);
      d.setHours(24, 0, 0, 0);
      nextAt = d.getTime();
    }
  }
  return { ok: left > 0, unlimited: false, left, limit: a.limit, nextAt };
}

/** Records one use, dropping entries older than any window we care about. */
export function consume(kind: UsageKind, usage: Usage, now = Date.now()): Usage {
  const keep = (usage[kind] ?? []).filter((t) => t >= now - WEEK - 86400000);
  return { ...usage, [kind]: [...keep, now] };
}

export function untilText(nextAt: number | null, now = Date.now()) {
  if (!nextAt) return "";
  const ms = Math.max(0, nextAt - now);
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.max(1, Math.floor((ms % 3600000) / 60000));
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}
