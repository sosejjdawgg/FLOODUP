// Figure-weights: reference scales define hidden weights; the user balances a final scale.
// Verified by checking the reference equations pin the weights down up to scale (rank k-1).

import type { Rng } from "./rng";

export const WEIGHT_SHAPES = ["orb", "cube", "pyramid", "gem"] as const;
export type WeightShape = (typeof WEIGHT_SHAPES)[number];

export interface Pan {
  left: WeightShape[];
  right: WeightShape[];
}

export interface WeightsPayload {
  shapes: WeightShape[];
  weights: Record<WeightShape, number>;
  references: Pan[];
  target: WeightShape[];
  tray: WeightShape[];
  maxPieces: number;
}

function sum(ws: Record<string, number>, xs: WeightShape[]) {
  return xs.reduce((s, x) => s + ws[x], 0);
}

/** Rank of the equation matrix (rows = left counts − right counts). */
function rank(rows: number[][]): number {
  const m = rows.map((r) => r.slice());
  let rk = 0;
  const cols = m[0]?.length ?? 0;
  for (let c = 0; c < cols && rk < m.length; c++) {
    let p = rk;
    while (p < m.length && Math.abs(m[p][c]) < 1e-9) p++;
    if (p === m.length) continue;
    [m[rk], m[p]] = [m[p], m[rk]];
    for (let r = 0; r < m.length; r++) {
      if (r === rk) continue;
      const f = m[r][c] / m[rk][c];
      for (let k = c; k < cols; k++) m[r][k] -= f * m[rk][k];
    }
    rk++;
  }
  return rk;
}

export function verifyWeights(p: WeightsPayload): boolean {
  const rows = p.references.map((pan) => p.shapes.map((s) => pan.left.filter((x) => x === s).length - pan.right.filter((x) => x === s).length));
  if (rank(rows) !== p.shapes.length - 1) return false;
  if (p.references.some((pan) => sum(p.weights, pan.left) !== sum(p.weights, pan.right))) return false;
  const target = sum(p.weights, p.target);
  return p.tray.some((s) => target % p.weights[s] === 0 && target / p.weights[s] <= p.maxPieces);
}

function combos(shapes: WeightShape[], maxItems: number): WeightShape[][] {
  const out: WeightShape[][] = [];
  const rec = (start: number, cur: WeightShape[]) => {
    if (cur.length) out.push(cur.slice());
    if (cur.length === maxItems) return;
    for (let i = start; i < shapes.length; i++) {
      cur.push(shapes[i]);
      rec(i, cur);
      cur.pop();
    }
  };
  rec(0, []);
  return out;
}

export function generateWeights(rng: Rng, level: number) {
  const k = level <= 2 ? 2 : level <= 5 ? 3 : 4;
  const maxSide = level <= 3 ? 3 : 4;
  for (let attempt = 0; attempt < 400; attempt++) {
    const shapes = rng.shuffle(WEIGHT_SHAPES).slice(0, k) as WeightShape[];
    const weights = {} as Record<WeightShape, number>;
    const used = new Set<number>();
    for (const s of shapes) {
      let w = rng.int(1, level <= 3 ? 4 : 6);
      while (used.has(w)) w = rng.int(1, 7);
      used.add(w);
      weights[s] = w;
    }
    const references: Pan[] = [];
    // Build equations that chain the shapes together.
    const order = rng.shuffle(shapes);
    for (let i = 1; i < k; i++) {
      const a = order[i];
      const pool = level >= 6 ? order.slice(0, i + 1) : [order[i - 1]];
      const leftSet = level >= 4 && rng.chance(0.5) ? [a, ...order.slice(0, i).filter(() => rng.chance(0.3))] : [a];
      const lefts = combos(leftSet, maxSide).filter((c) => c.includes(a));
      const rights = combos(pool.filter((x) => !leftSet.includes(x)).length ? pool.filter((x) => !leftSet.includes(x)) : [order[i - 1]], maxSide);
      const pairs: Pan[] = [];
      for (const L of lefts) for (const R of rights) if (sum(weights, L) === sum(weights, R) && !R.some((x) => L.includes(x))) pairs.push({ left: L, right: R });
      if (!pairs.length) break;
      // Prefer equations that aren't trivially one-to-one.
      pairs.sort((x, y) => y.left.length + y.right.length - (x.left.length + x.right.length));
      references.push(rng.pick(pairs.slice(0, Math.max(1, Math.ceil(pairs.length / 2)))));
    }
    if (references.length !== k - 1) continue;

    const targetShapes = rng.shuffle(shapes).slice(0, level >= 5 ? 2 : 1);
    const target: WeightShape[] = [];
    const n = rng.int(level <= 2 ? 1 : 2, level >= 7 ? 4 : 3);
    for (let i = 0; i < n; i++) target.push(targetShapes[i % targetShapes.length]);
    target.sort();
    const tray = shapes.filter((s) => !target.includes(s));
    if (!tray.length) continue;
    const payload: WeightsPayload = { shapes, weights, references, target, tray, maxPieces: 10 };
    if (!verifyWeights(payload)) continue;
    const unit = tray.find((s) => sum(weights, target) % weights[s] === 0)!;
    const answerCount = sum(weights, target) / weights[unit];
    return {
      payload,
      tags: [`weights:${k}-shapes`],
      explain: [
        `Hidden weights: ${shapes.map((s) => `${s} = ${weights[s]}`).join(", ")}.`,
        `The left pan totals ${sum(weights, target)}, so for example ${answerCount} × ${unit} balances it.`,
      ],
    };
  }
  throw new Error("weights generator failed");
}

export function panWeight(p: WeightsPayload, xs: WeightShape[]) {
  return sum(p.weights, xs);
}
