import { describe, expect, it } from "vitest";
import { makeRng } from "./rng";
import { generateMatrix, generateLines, sameCell, verifyMatrix, predictHidden } from "./matrix";
import { generateSequence, verifySequence } from "./sequence";
import { generateWeights, verifyWeights, panWeight } from "./weights";
import { generateRotation, generateOrient, canonical, ROTATIONS, orientationMatches, moveDistance } from "./spatial";
import { generateSpan } from "./memory";
import { buildItem } from "./bank";
import { createSession, nextItem, record, isFinished } from "./session";
import { eap } from "./irt";
import { practiceSet, scores, contributions } from "./profile";

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

describe("matrix generator", () => {
  it("produces verified items with exactly one correct option at every level", () => {
    for (const level of LEVELS)
      for (let seed = 0; seed < 40; seed++) {
        const { payload } = generateMatrix(makeRng(seed * 31 + level), level);
        expect(verifyMatrix(payload.grid, payload.varied)).toBe(true);
        expect(payload.options).toHaveLength(8);
        const matches = payload.options.filter((o) => sameCell(o, payload.answer));
        expect(matches).toHaveLength(1);
        expect(sameCell(payload.options[payload.answerIndex], payload.answer)).toBe(true);
      }
  });

  it("balances distractor features so no attribute value gives the answer away", () => {
    for (let seed = 0; seed < 30; seed++) {
      const { payload } = generateMatrix(makeRng(seed), 6);
      for (const attr of ["shape", "count", "tone", "size"] as const) {
        const withAnswerValue = payload.options.filter((o) => o[attr] === payload.answer[attr]).length;
        expect([4, 8]).toContain(withAnswerValue);
      }
    }
  });

  it("detects ambiguous rule interpretations", () => {
    // Row progression says 4, but column progression says something else.
    expect(predictHidden([1, 2, 3, 2, 3, 4, 3, 4]).size).toBe(1);
    expect(predictHidden([1, 2, 3, 1, 2, 3, 2, 2]).size).toBe(0);
  });

  it("line overlays have a unique op and answer", () => {
    for (const level of LEVELS)
      for (let seed = 0; seed < 20; seed++) {
        const { payload } = generateLines(makeRng(seed + level * 100), level);
        expect(payload.options[payload.answerIndex]).toBe(payload.answer);
        expect(new Set(payload.options).size).toBe(8);
      }
  });
});

describe("sequence generator", () => {
  it("every item has a single consistent answer", () => {
    for (const level of LEVELS)
      for (let seed = 0; seed < 40; seed++) {
        const { payload } = generateSequence(makeRng(seed * 7 + level), level);
        if (level < 9) expect(verifySequence(payload.terms, payload.answer)).toBe(true);
        expect(payload.options[payload.answerIndex]).toBe(payload.answer);
        expect(new Set(payload.options).size).toBe(4);
      }
  });
});

describe("weights generator", () => {
  it("references pin down weights and the target is balanceable from the tray", () => {
    for (const level of LEVELS)
      for (let seed = 0; seed < 25; seed++) {
        const { payload } = generateWeights(makeRng(seed * 13 + level), level);
        expect(verifyWeights(payload)).toBe(true);
        for (const ref of payload.references) expect(panWeight(payload, ref.left)).toBe(panWeight(payload, ref.right));
        expect(payload.tray.some((t) => payload.target.includes(t))).toBe(false);
      }
  });
});

describe("spatial generators", () => {
  it("has 24 rotations", () => expect(ROTATIONS).toHaveLength(24));

  it("rotation items have exactly one congruent option", () => {
    for (const level of LEVELS)
      for (let seed = 0; seed < 15; seed++) {
        const { payload } = generateRotation(makeRng(seed + level * 50), level);
        const c = canonical(payload.target);
        expect(payload.options.filter((o) => canonical(o.cubes) === c)).toHaveLength(1);
        expect(canonical(payload.options[payload.answerIndex].cubes)).toBe(c);
      }
  });

  it("orient items start away from the target at the intended distance", () => {
    for (const level of [1, 4, 8])
      for (let seed = 0; seed < 10; seed++) {
        const { payload } = generateOrient(makeRng(seed + level), level);
        expect(orientationMatches(payload.cubes, payload.startRot, payload.targetRot)).toBe(false);
        expect(moveDistance(payload.startRot, payload.targetRot)).toBe(payload.minMoves);
      }
  });
});

describe("memory", () => {
  it("span sequences have no repeats", () => {
    for (const level of LEVELS) {
      const { payload } = generateSpan(makeRng(level), level);
      expect(new Set(payload.sequence).size).toBe(payload.sequence.length);
    }
  });
});

describe("IRT + session", () => {
  it("EAP moves up with correct answers and down with errors", () => {
    const up = eap([{ a: 1.5, b: 0, c: 0, correct: true }, { a: 1.5, b: 1, c: 0, correct: true }]);
    const down = eap([{ a: 1.5, b: 0, c: 0, correct: false }, { a: 1.5, b: -1, c: 0, correct: false }]);
    expect(up.theta).toBeGreaterThan(0.5);
    expect(down.theta).toBeLessThan(-0.5);
    expect(up.se).toBeLessThan(1);
  });

  it("runs a full simulated session and produces scores, contributions and practice", () => {
    let s = createSession("standard", 1234);
    const trueTheta = 1;
    const rng = makeRng(99);
    while (!isFinished(s)) {
      const item = nextItem(s)!;
      const p = 1 / (1 + Math.exp(-1.7 * item.a * (trueTheta - item.b)));
      const correct = rng.next() < p;
      s = record(s, item, { correct, events: [], rtMs: 15000, firstActionMs: 3000, revisions: 1, steps: 3 });
    }
    const sc = scores(s);
    expect(sc.iq).toBeGreaterThan(90);
    expect(sc.ciLow).toBeLessThan(sc.iq);
    const contrib = contributions(s);
    const sum = contrib.fluid.reduce((a, c) => a + c.weight, 0);
    expect(sum).toBeCloseTo(1, 5);
    expect(practiceSet(s, 5).length).toBeGreaterThan(0);
  });

  it("builds every item kind deterministically from a seed", () => {
    for (const kind of ["matrix", "lines", "sequence", "weights", "rotation", "orient", "span", "speed"] as const) {
      const a = buildItem(kind, 5, false, 42);
      const b = buildItem(kind, 5, false, 42);
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    }
  });
});
