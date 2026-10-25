import { describe, expect, it } from "vitest";
import { consume, gate, untilText, type Usage } from "./access";
import { isValidCode, makeCode } from "./unlockCode";

const DAY = 86400000;

describe("free plan", () => {
  it("allows one full assessment per rolling week", () => {
    const now = new Date(2026, 9, 25, 15, 0).getTime();
    let u: Usage = {};
    expect(gate("full", u, false, now).ok).toBe(true);
    u = consume("full", u, now);
    const g = gate("full", u, false, now + 2 * DAY);
    expect(g.ok).toBe(false);
    expect(g.nextAt).toBe(now + 7 * DAY);
    expect(gate("full", u, false, now + 7 * DAY + 1).ok).toBe(true);
  });

  it("daily allowances reset at local midnight", () => {
    const now = new Date(2026, 9, 25, 23, 0).getTime();
    let u: Usage = {};
    for (let i = 0; i < 3; i++) u = consume("lesson", u, now);
    expect(gate("lesson", u, false, now).left).toBe(0);
    expect(gate("lesson", u, false, now).nextAt).toBe(new Date(2026, 9, 26, 0, 0).getTime());
    expect(gate("lesson", u, false, new Date(2026, 9, 26, 0, 1).getTime()).left).toBe(3);
  });

  it("the Pass removes every limit", () => {
    let u: Usage = {};
    for (let i = 0; i < 50; i++) u = consume("word", u);
    expect(gate("word", u, true).ok).toBe(true);
    expect(gate("pulseReplay", {}, true).ok).toBe(true);
    expect(gate("pulseReplay", {}, false).ok).toBe(false);
  });

  it("formats waits", () => {
    expect(untilText(Date.now() + 3 * DAY + 4 * 3600000 + 1000)).toBe("3d 4h");
    expect(untilText(Date.now() + 90 * 60000 + 1000)).toBe("1h 30m");
  });
});

describe("unlock codes", () => {
  it("generated codes validate, in any case or spacing", () => {
    for (let i = 0; i < 200; i++) {
      const c = makeCode();
      expect(isValidCode(c)).toBe(true);
      expect(isValidCode(c.toLowerCase().replace(/-/g, " "))).toBe(true);
    }
  });

  it("rejects typos and made-up codes", () => {
    const c = makeCode();
    const typo = c.slice(0, -1) + (c.endsWith("A") ? "B" : "A");
    expect(isValidCode(typo)).toBe(false);
    let accepted = 0;
    for (let i = 0; i < 2000; i++) {
      const fake = "AIQ-" + Array.from({ length: 15 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
      if (isValidCode(fake)) accepted++;
    }
    expect(accepted).toBe(0);
  });
});
