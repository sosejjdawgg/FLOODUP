// Turns (kind, level, seed) into a calibrated item and picks the next item adaptively.

import { makeRng, hashSeed, type Rng } from "./rng";
import type { Domain, Item, ItemKind } from "./types";
import { generateMatrix, generateLines } from "./matrix";
import { generateSequence } from "./sequence";
import { generateWeights } from "./weights";
import { generateRotation, generateOrient } from "./spatial";
import { generateSpan } from "./memory";
import { generateSpeed } from "./speed";

/**
 * Provisional calibration: difficulty b = base + slope·(level−1).
 * These are design-time estimates, not norms from a standardisation sample.
 */
const CAL: Record<ItemKind, { base: number; slope: number; a: number; domain: Domain }> = {
  matrix: { base: -2.0, slope: 0.5, a: 1.6, domain: "fluid" },
  lines: { base: -1.6, slope: 0.45, a: 1.4, domain: "fluid" },
  sequence: { base: -2.1, slope: 0.5, a: 1.4, domain: "quant" },
  weights: { base: -1.8, slope: 0.55, a: 1.3, domain: "quant" },
  rotation: { base: -1.8, slope: 0.45, a: 1.2, domain: "spatial" },
  orient: { base: -1.6, slope: 0.45, a: 1.1, domain: "spatial" },
  span: { base: -2.0, slope: 0.5, a: 1.3, domain: "memory" },
  speed: { base: -2.0, slope: 0.5, a: 0.8, domain: "speed" },
};

const CONSTRUCT_BONUS = 0.25; // open construction removes guessing, so it is a little harder

export function difficultyOf(kind: ItemKind, level: number, constructive: boolean) {
  const cal = CAL[kind];
  return cal.base + cal.slope * (level - 1) + (constructive && (kind === "matrix" || kind === "lines" || kind === "sequence") ? CONSTRUCT_BONUS : 0);
}

export function levelFor(kind: ItemKind, theta: number, constructive: boolean, rng?: Rng) {
  const cal = CAL[kind];
  const adj = constructive && (kind === "matrix" || kind === "lines" || kind === "sequence") ? CONSTRUCT_BONUS : 0;
  let lv = Math.round((theta - cal.base - adj) / cal.slope + 1);
  if (rng && rng.chance(0.3)) lv += rng.pick([-1, 1]);
  return Math.max(1, Math.min(9, lv));
}

export function speedTrialB(level: number) {
  return CAL.speed.base + CAL.speed.slope * (level - 1);
}
export const SPEED_A = CAL.speed.a;

export function buildItem(kind: ItemKind, level: number, constructive: boolean, seed: number): Item {
  const rng = makeRng(seed);
  const cal = CAL[kind];
  const b = difficultyOf(kind, level, constructive);
  const base = { id: `${kind}-${seed.toString(36)}`, domain: cal.domain, level, a: cal.a, b, constructive };
  switch (kind) {
    case "matrix": {
      const g = generateMatrix(rng, level);
      const n = g.payload.varied.length;
      return { ...base, kind, payload: g.payload, tags: g.tags, explain: g.explain, c: constructive ? 0 : 1 / 8, label: `Matrix · ${n} rule${n > 1 ? "s" : ""}${constructive ? " · built" : ""}` };
    }
    case "lines": {
      const g = generateLines(rng, level);
      return { ...base, kind, payload: g.payload, tags: g.tags, explain: g.explain, c: constructive ? 0 : 1 / 8, label: `Overlay · ${g.payload.op.toUpperCase()}${constructive ? " · built" : ""}` };
    }
    case "sequence": {
      const g = generateSequence(rng, level);
      return { ...base, kind, payload: g.payload, tags: g.tags, explain: g.explain, c: constructive ? 0 : 1 / 4, label: `Series · ${g.tags[0].split(":")[1]}${constructive ? " · typed" : ""}` };
    }
    case "weights": {
      const g = generateWeights(rng, level);
      return { ...base, constructive: true, kind, payload: g.payload, tags: g.tags, explain: g.explain, c: 0, label: `Weights · ${g.payload.shapes.length} shapes` };
    }
    case "rotation": {
      const g = generateRotation(rng, level);
      return { ...base, constructive: false, kind, payload: g.payload, tags: g.tags, explain: g.explain, c: 1 / 4, label: `Rotation · ${g.payload.target.length} cubes` };
    }
    case "orient": {
      const g = generateOrient(rng, level);
      return { ...base, constructive: true, kind, payload: g.payload, tags: g.tags, explain: g.explain, c: 0, label: `Orient · ${g.payload.minMoves} turn${g.payload.minMoves > 1 ? "s" : ""}` };
    }
    case "span": {
      const g = generateSpan(rng, level);
      return { ...base, constructive: true, kind, payload: g.payload, tags: g.tags, explain: g.explain, c: 0, label: `Span · ${g.payload.sequence.length} ${g.payload.backward ? "backward" : "forward"}` };
    }
    case "speed": {
      const g = generateSpeed(rng, level);
      return { ...base, constructive: false, kind, payload: g.payload, tags: g.tags, explain: g.explain, c: 0.2, label: `Symbol search · ${g.payload.trials.length} trials` };
    }
  }
}

export type TestMode = "standard" | "quick" | "pulse" | "practice";

export const PLANS: Record<Exclude<TestMode, "practice">, Domain[]> = {
  standard: ["fluid", "quant", "spatial", "memory", "fluid", "quant", "speed", "spatial", "fluid", "memory", "quant", "fluid", "spatial", "memory", "fluid", "quant", "spatial", "fluid"],
  quick: ["fluid", "quant", "spatial", "memory", "fluid", "speed", "quant", "spatial", "fluid", "memory"],
  pulse: ["fluid", "quant", "spatial", "memory", "fluid"],
};

/** Pick item kind + presentation for a domain, avoiding long runs of the same kind. */
export function chooseKind(domain: Domain, rng: Rng, history: ItemKind[]): { kind: ItemKind; constructive: boolean } {
  const last = history.slice(-4);
  const pick = (a: ItemKind, b: ItemKind, pa: number): ItemKind => {
    const countA = last.filter((k) => k === a).length;
    const countB = last.filter((k) => k === b).length;
    const p = pa + (countB - countA) * 0.2;
    return rng.chance(Math.max(0.1, Math.min(0.9, p))) ? a : b;
  };
  switch (domain) {
    case "fluid": {
      const kind = pick("matrix", "lines", 0.68);
      return { kind, constructive: rng.chance(0.42) };
    }
    case "quant": {
      const kind = pick("sequence", "weights", 0.58);
      return { kind, constructive: kind === "weights" || rng.chance(0.5) };
    }
    case "spatial": {
      const kind = pick("rotation", "orient", 0.6);
      return { kind, constructive: kind === "orient" };
    }
    case "memory":
      return { kind: "span", constructive: true };
    case "speed":
      return { kind: "speed", constructive: false };
  }
}

export function itemSeed(sessionSeed: number, index: number) {
  return hashSeed(sessionSeed, "item", index);
}
