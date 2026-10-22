import { describe, expect, it } from "vitest";
import { bestStreak, logToday, monthTotals, recentStudy, trainingStreak } from "./activity";
import { dayKey, newProfile } from "./storage";

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dayKey(d);
};

describe("activity log", () => {
  it("accumulates a day's entries", () => {
    let p = newProfile("A", 200);
    p = logToday(p, { words: 1, xp: 8, studyXp: 8 });
    p = logToday(p, { lessons: 1, xp: 50, studyXp: 50 });
    const d = p.activity[daysAgo(0)];
    expect(d).toMatchObject({ words: 1, lessons: 1, xp: 58, studyXp: 58, tests: 0 });
  });

  it("only counts Study Hall work as recent study, within the window", () => {
    let p = newProfile("A", 200);
    expect(recentStudy(p)).toBe(false);
    p = logToday(p, { tests: 1, xp: 120 });
    expect(recentStudy(p)).toBe(false); // a test is not revision
    p = logToday(p, { words: 1 }, daysAgo(2));
    expect(recentStudy(p, 3)).toBe(true);
    expect(recentStudy(p, 2)).toBe(false);
  });

  it("computes current and best streaks", () => {
    let p = newProfile("A", 200);
    for (const n of [0, 1, 2, 5, 6, 7, 8]) p = logToday(p, { words: 1 }, daysAgo(n));
    expect(trainingStreak(p)).toBe(3);
    expect(bestStreak(p)).toBe(4);
  });

  it("a streak survives until the end of today", () => {
    let p = newProfile("A", 200);
    p = logToday(p, { pulses: 1 }, daysAgo(1));
    p = logToday(p, { pulses: 1 }, daysAgo(2));
    expect(trainingStreak(p)).toBe(2);
  });

  it("totals a month", () => {
    let p = newProfile("A", 200);
    p = logToday(p, { words: 2, xp: 16 }, "2026-03-04");
    p = logToday(p, { tests: 1, xp: 120 }, "2026-03-09");
    p = logToday(p, { words: 1, xp: 8 }, "2026-04-01");
    const t = monthTotals(p, 2026, 2);
    expect(t).toMatchObject({ words: 2, tests: 1, xp: 136, days: 2, studyDays: 1 });
  });
});
