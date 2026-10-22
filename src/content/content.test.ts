import { describe, expect, it } from "vitest";
import { buildItem } from "../engine/bank";
import { hashSeed } from "../engine/rng";
import { levelOf, stageOf, STAGES } from "../engine/progress";
import { LESSONS } from "./lessons";
import { ALL_WORDS } from "./vocab";

describe("vocabulary", () => {
  it("has unique ids and every sentence contains its term (fill-the-blank needs it)", () => {
    expect(new Set(ALL_WORDS.map((w) => w.id)).size).toBe(ALL_WORDS.length);
    for (const w of ALL_WORDS) {
      const re = new RegExp(w.term.replace(/[-\s]/g, "[-\\s]"), "i");
      expect(re.test(w.sentence), `${w.term}: "${w.sentence}"`).toBe(true);
    }
  });
});

describe("lessons", () => {
  it("covers every puzzle type, references real vocab and has three examples with hints", () => {
    expect(LESSONS.map((l) => l.id).sort()).toEqual(["lines", "matrix", "orient", "rotation", "sequence", "span", "speed", "weights"]);
    const ids = new Set(ALL_WORDS.map((w) => w.id));
    for (const l of LESSONS) {
      for (const t of l.terms) expect(ids.has(t), `${l.id} → ${t}`).toBe(true);
      expect(l.examples).toHaveLength(3);
      for (const e of l.examples) expect(e.hints.length).toBeGreaterThan(0);
    }
  });

  it("every tagged example can be generated with that exact rule", () => {
    for (const l of LESSONS)
      l.examples.forEach((e, i) => {
        if (!e.tag) return;
        let found = false;
        for (let k = 0; k < 400 && !found; k++) {
          try {
            found = buildItem(l.id, e.level, e.constructive, hashSeed("lesson", l.id, i, 0, k)).tags.includes(e.tag);
          } catch {
            /* next seed */
          }
        }
        expect(found, `${l.id} example ${i} (${e.tag})`).toBe(true);
      });
  });
});

describe("progression", () => {
  it("stages and levels increase with XP", () => {
    expect(stageOf(0)).toBe(0);
    expect(stageOf(STAGES[1].min)).toBe(1);
    expect(stageOf(99999)).toBe(STAGES.length - 1);
    expect(levelOf(0)).toBe(1);
    expect(levelOf(1000)).toBeGreaterThan(levelOf(100));
  });
});
