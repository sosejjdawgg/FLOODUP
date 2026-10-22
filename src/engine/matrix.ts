// Procedural 3x3 matrix generator with a rule verifier.
// Two families: attribute matrices (shape/count/rotation/tone/size rules)
// and line-overlay matrices (OR / XOR / AND / difference).

import type { Rng } from "./rng";

export const SHAPES = ["circle", "square", "triangle", "hexagon", "diamond", "star", "arrow", "wedge", "chevron", "flag"] as const;
export type ShapeKind = (typeof SHAPES)[number];
export const SYMMETRIC: ShapeKind[] = ["circle", "square", "triangle", "hexagon", "diamond", "star"];
export const ASYMMETRIC: ShapeKind[] = ["arrow", "wedge", "chevron", "flag"];

/** Rotation period of each shape in 45° steps (circle looks identical at every step). */
export const ROT_PERIOD: Record<ShapeKind, number> = {
  circle: 1, square: 2, diamond: 4, hexagon: 4, triangle: 8, star: 8,
  arrow: 8, wedge: 8, chevron: 8, flag: 8,
};

export interface Cell {
  shape: ShapeKind;
  count: number; // 1..4
  rot: number; // 0..7, ×45°
  tone: number; // 0 solid, 1 outline, 2 striped
  size: number; // 0 small, 1 medium, 2 large
}

export type Attr = keyof Cell;
export const ATTRS: Attr[] = ["shape", "count", "rot", "tone", "size"];
type RuleKind = "constant" | "progression" | "distribution";

interface AttrRule {
  attr: Attr;
  kind: RuleKind;
  value: (r: number, c: number) => number;
  explain?: string;
  tag?: string;
}

export interface MatrixPayload {
  grid: Cell[]; // 9 cells, index 8 is the hidden answer
  answer: Cell;
  options: Cell[];
  answerIndex: number;
  tray: ShapeKind[];
  varied: Attr[];
}

const TONE_NAMES = ["solid", "outline", "striped"];
const SIZE_NAMES = ["small", "medium", "large"];

function shapeIndex(s: ShapeKind) {
  return SHAPES.indexOf(s);
}

export function sameCell(a: Cell, b: Cell): boolean {
  if (a.shape !== b.shape || a.count !== b.count || a.tone !== b.tone || a.size !== b.size) return false;
  const p = ROT_PERIOD[a.shape];
  return ((a.rot - b.rot) % p + p) % p === 0;
}

const mod = (x: number, m: number) => ((x % m) + m) % m;

/**
 * Every rule interpretation a reasonable solver could infer from the eight visible cells.
 * Returns the set of values those interpretations predict for the hidden cell.
 */
export function predictHidden(vals: number[], m?: number): Set<number> {
  const g = (r: number, c: number) => vals[r * 3 + c];
  const norm = (x: number) => (m ? mod(x, m) : x);
  const diff = (x: number, y: number) => (m ? mod(y - x, m) : y - x);
  const out = new Set<number>();

  if (vals.every((v) => v === vals[0])) out.add(vals[0]);
  // Each row constant
  if (g(0, 0) === g(0, 1) && g(0, 1) === g(0, 2) && g(1, 0) === g(1, 1) && g(1, 1) === g(1, 2) && g(2, 0) === g(2, 1)) out.add(g(2, 0));
  // Each column constant
  if (g(0, 0) === g(1, 0) && g(1, 0) === g(2, 0) && g(0, 1) === g(1, 1) && g(1, 1) === g(2, 1) && g(0, 2) === g(1, 2)) out.add(g(0, 2));
  // Row-wise arithmetic progression with a common step
  {
    const d = diff(g(0, 0), g(0, 1));
    if (diff(g(0, 1), g(0, 2)) === d && diff(g(1, 0), g(1, 1)) === d && diff(g(1, 1), g(1, 2)) === d && diff(g(2, 0), g(2, 1)) === d)
      out.add(norm(g(2, 1) + d));
  }
  // Column-wise arithmetic progression
  {
    const d = diff(g(0, 0), g(1, 0));
    if (diff(g(1, 0), g(2, 0)) === d && diff(g(0, 1), g(1, 1)) === d && diff(g(1, 1), g(2, 1)) === d && diff(g(0, 2), g(1, 2)) === d)
      out.add(norm(g(1, 2) + d));
  }
  // Row distribution of three values
  {
    const s0 = new Set([g(0, 0), g(0, 1), g(0, 2)]);
    const s1 = new Set([g(1, 0), g(1, 1), g(1, 2)]);
    if (s0.size === 3 && [...s1].every((v) => s0.has(v)) && s1.size === 3 && g(2, 0) !== g(2, 1) && s0.has(g(2, 0)) && s0.has(g(2, 1)))
      out.add([...s0].find((v) => v !== g(2, 0) && v !== g(2, 1))!);
  }
  // Column distribution of three values
  {
    const s0 = new Set([g(0, 0), g(1, 0), g(2, 0)]);
    const s1 = new Set([g(0, 1), g(1, 1), g(2, 1)]);
    if (s0.size === 3 && s1.size === 3 && [...s1].every((v) => s0.has(v)) && g(0, 2) !== g(1, 2) && s0.has(g(0, 2)) && s0.has(g(1, 2)))
      out.add([...s0].find((v) => v !== g(0, 2) && v !== g(1, 2))!);
  }
  return out;
}

function attrNum(cell: Cell, attr: Attr): number {
  return attr === "shape" ? shapeIndex(cell.shape) : (cell[attr] as number);
}

/** The verifier: every visible-cell interpretation must agree on exactly the intended answer. */
export function verifyMatrix(grid: Cell[], varied: Attr[]): boolean {
  for (const attr of ATTRS) {
    const vals = grid.slice(0, 8).map((c) => attrNum(c, attr));
    const preds = predictHidden(vals, attr === "rot" ? 8 : undefined);
    const truth = attrNum(grid[8], attr);
    if (preds.size !== 1 || !preds.has(truth)) return false;
  }
  // Rotation must actually be visible when it varies.
  if (varied.includes("rot") && grid.some((c) => ROT_PERIOD[c.shape] !== 8)) return false;
  return true;
}

const LEVEL_SPEC: { n: number; kinds: Attr[]; rot: boolean }[] = [
  { n: 1, kinds: ["count", "shape"], rot: false }, // 1
  { n: 1, kinds: ["tone", "size", "count", "shape", "rot"], rot: true }, // 2
  { n: 2, kinds: ["count", "shape", "tone", "size"], rot: false }, // 3
  { n: 2, kinds: ["count", "shape", "tone", "size", "rot"], rot: true }, // 4
  { n: 3, kinds: ["count", "shape", "tone", "size"], rot: false }, // 5
  { n: 3, kinds: ["count", "shape", "tone", "size", "rot"], rot: true }, // 6
  { n: 4, kinds: ["count", "shape", "tone", "size", "rot"], rot: true }, // 7
  { n: 4, kinds: ["count", "shape", "tone", "size", "rot"], rot: true }, // 8
  { n: 5, kinds: ["count", "shape", "tone", "size", "rot"], rot: true }, // 9
];

function pickDistinct(rng: Rng, pool: number[], k: number): number[] {
  return rng.shuffle(pool).slice(0, k);
}

function buildRule(attr: Attr, kind: RuleKind, rng: Rng, level: number, rotShape: boolean): AttrRule {
  const dir = level >= 8 && rng.chance(0.5) ? -1 : 1;
  const dist = (vals: number[]) => (r: number, c: number) => vals[mod(c + dir * r, 3)];
  switch (attr) {
    case "shape": {
      const pool = (rotShape ? ASYMMETRIC : SYMMETRIC).map(shapeIndex);
      if (kind === "constant") {
        const v = rng.pick(pool);
        return { attr, kind, value: () => v };
      }
      const vals = pickDistinct(rng, pool, 3);
      return {
        attr, kind, value: dist(vals), tag: "distribution:shape",
        explain: "Each row contains each of three shapes exactly once.",
      };
    }
    case "count": {
      if (kind === "constant") {
        const v = rng.int(1, 3);
        return { attr, kind, value: () => v };
      }
      if (kind === "progression") {
        const step = rng.pick([1, -1]);
        const starts = [0, 1, 2].map(() => (step === 1 ? rng.int(1, 2) : rng.int(3, 4)));
        return {
          attr, kind, value: (r, c) => starts[r] + step * c, tag: "progression:count",
          explain: `Across each row, the number of shapes ${step === 1 ? "goes up" : "goes down"} by one.`,
        };
      }
      const vals = pickDistinct(rng, [1, 2, 3, 4], 3);
      return {
        attr, kind, value: dist(vals), tag: "distribution:count",
        explain: `Each row shows ${vals.slice().sort().join(", ")} shapes, once each.`,
      };
    }
    case "rot": {
      if (kind === "constant") {
        const v = rotShape ? rng.int(0, 7) : 0;
        return { attr, kind, value: () => v };
      }
      if (kind === "progression") {
        const step = rng.pick(level >= 6 ? [1, -1, 2, -2, 3] : [2, -2, 1]);
        const starts = [0, 1, 2].map(() => rng.int(0, 7));
        const deg = Math.abs(step) * 45;
        return {
          attr, kind, value: (r, c) => mod(starts[r] + step * c, 8), tag: "progression:rotation",
          explain: `Across each row, the shape turns ${deg}° ${step > 0 ? "clockwise" : "counter-clockwise"}.`,
        };
      }
      const vals = pickDistinct(rng, [0, 1, 2, 3, 4, 5, 6, 7], 3);
      return {
        attr, kind, value: dist(vals), tag: "distribution:rotation",
        explain: "Each row uses the same three orientations, once each.",
      };
    }
    case "tone": {
      if (kind === "constant") {
        const v = rng.int(0, 2);
        return { attr, kind, value: () => v };
      }
      const vals = rng.shuffle([0, 1, 2]);
      return {
        attr, kind, value: dist(vals), tag: "distribution:fill",
        explain: "Each row contains a solid, an outlined and a striped version once each.",
      };
    }
    case "size": {
      if (kind === "constant") {
        const v = rng.int(0, 2);
        return { attr, kind, value: () => v };
      }
      if (kind === "progression") {
        const step = rng.pick([1, -1]);
        return {
          attr, kind, value: (_r, c) => (step === 1 ? c : 2 - c), tag: "progression:size",
          explain: `Across each row, shapes ${step === 1 ? "grow" : "shrink"} one size.`,
        };
      }
      const vals = rng.shuffle([0, 1, 2]);
      return {
        attr, kind, value: dist(vals), tag: "distribution:size",
        explain: "Each row contains a small, medium and large version once each.",
      };
    }
  }
}

function kindFor(attr: Attr, rng: Rng): RuleKind {
  if (attr === "shape" || attr === "tone") return "distribution";
  return rng.chance(0.6) ? "progression" : "distribution";
}

export function generateMatrix(rng: Rng, level: number): { payload: MatrixPayload; tags: string[]; explain: string[] } {
  const spec = LEVEL_SPEC[Math.max(0, Math.min(8, level - 1))];
  for (let attempt = 0; attempt < 200; attempt++) {
    let varied = rng.shuffle(spec.kinds).slice(0, spec.n);
    if (!spec.rot) varied = varied.filter((a) => a !== "rot");
    while (varied.length < spec.n) {
      const extra = rng.pick(spec.kinds.filter((k) => !varied.includes(k) && k !== "rot"));
      varied.push(extra);
    }
    const rotShape = varied.includes("rot") || rng.chance(0.25);
    const rules = ATTRS.map((attr) =>
      buildRule(attr, varied.includes(attr) ? kindFor(attr, rng) : "constant", rng, level, rotShape),
    );
    const grid: Cell[] = [];
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) {
        const v = (a: Attr) => rules.find((x) => x.attr === a)!.value(r, c);
        grid.push({ shape: SHAPES[v("shape")], count: v("count"), rot: v("rot"), tone: v("tone"), size: v("size") });
      }
    if (grid.some((c) => c.count < 1 || c.count > 4)) continue;
    if (!verifyMatrix(grid, varied)) continue;

    const answer = grid[8];
    const options = buildOptions(rng, grid, varied, rotShape);
    if (!options) continue;
    const order = rng.shuffle(options.map((_, i) => i));
    const shuffled = order.map((i) => options[i]);
    const answerIndex = order.indexOf(0);

    const trayPool = new Set<ShapeKind>(grid.map((c) => c.shape));
    const extra = rng.shuffle((rotShape ? ASYMMETRIC : SYMMETRIC).filter((s) => !trayPool.has(s)));
    const tray = rng.shuffle([...trayPool, ...extra].slice(0, Math.max(4, trayPool.size + 1)));

    const active = rules.filter((r) => varied.includes(r.attr));
    const fixed = ATTRS.filter((a) => !varied.includes(a)).map(attrName);
    const explain = active.map((r) => r.explain!).concat(fixed.length ? [`${capital(listJoin(fixed))} stay${fixed.length === 1 ? "s" : ""} the same everywhere.`] : []);
    const tags = active.map((r) => r.tag!).concat([`rules:${varied.length}`]);
    return { payload: { grid, answer, options: shuffled, answerIndex, tray, varied }, tags, explain };
  }
  throw new Error("matrix generator failed to produce a verified item");
}

function attrName(a: Attr) {
  return { shape: "shape", count: "count", rot: "orientation", tone: "fill", size: "size" }[a];
}
function capital(s: string) {
  return s[0].toUpperCase() + s.slice(1);
}
function listJoin(xs: string[]) {
  return xs.length <= 1 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];
}

/**
 * Balanced factorial distractors: three attributes each take the answer's value or one plausible
 * alternative, giving 8 options where every attribute value appears exactly half the time.
 * That removes the "pick the most common features" shortcut generated sets usually leak.
 */
function buildOptions(rng: Rng, grid: Cell[], varied: Attr[], rotShape: boolean): Cell[] | null {
  const answer = grid[8];
  const canRotate = ROT_PERIOD[answer.shape] === 8;
  const candidates: Attr[] = rng.shuffle(varied).concat(rng.shuffle(ATTRS.filter((a) => !varied.includes(a))));
  const chosen: Attr[] = [];
  const alts: Partial<Record<Attr, number | ShapeKind>> = {};
  for (const attr of candidates) {
    if (chosen.length === 3) break;
    if (attr === "rot" && !canRotate) continue;
    const alt = altValue(rng, grid, attr, rotShape || chosen.includes("rot"));
    if (alt === null) continue;
    chosen.push(attr);
    alts[attr] = alt;
  }
  if (chosen.length < 3) return null;
  if (chosen.includes("rot") && alts.shape !== undefined && ROT_PERIOD[alts.shape as ShapeKind] !== 8) return null;
  const options: Cell[] = [];
  for (let mask = 0; mask < 8; mask++) {
    const cell: Cell = { ...answer };
    chosen.forEach((attr, i) => {
      if (mask & (1 << i)) (cell as unknown as Record<string, unknown>)[attr] = alts[attr];
    });
    options.push(cell);
  }
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (sameCell(options[i], options[j])) return null;
  return options;
}

function altValue(rng: Rng, grid: Cell[], attr: Attr, needAsym: boolean): number | ShapeKind | null {
  const ans = grid[8][attr];
  const seen = rng.shuffle(grid.slice(0, 8).map((c) => c[attr]).filter((v) => v !== ans));
  if (attr === "shape") {
    const pool = needAsym ? ASYMMETRIC : SHAPES.slice();
    const fromGrid = (seen as ShapeKind[]).find((s) => pool.includes(s));
    return fromGrid ?? rng.pick(pool.filter((s) => s !== ans));
  }
  if (seen.length) return seen[0] as number;
  const range = { count: [1, 2, 3, 4], rot: [0, 1, 2, 3, 4, 5, 6, 7], tone: [0, 1, 2], size: [0, 1, 2] }[attr as Exclude<Attr, "shape">];
  const pool = range.filter((v) => v !== ans);
  return pool.length ? rng.pick(pool) : null;
}

export function describeCell(c: Cell): string {
  return `${c.count} ${SIZE_NAMES[c.size]} ${TONE_NAMES[c.tone]} ${c.shape}${c.count > 1 ? "s" : ""}${ROT_PERIOD[c.shape] > 1 && c.rot ? ` turned ${c.rot * 45}°` : ""}`;
}

// ───────────────────────── Line-overlay matrices ─────────────────────────

export const SEGMENTS: [number, number, number, number][] = [
  [0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0], // sides
  [0.5, 0.5, 0, 0], [0.5, 0.5, 1, 0], [0.5, 0.5, 1, 1], [0.5, 0.5, 0, 1], // diagonal spokes
  [0.5, 0.5, 0.5, 0], [0.5, 0.5, 1, 0.5], [0.5, 0.5, 0.5, 1], [0.5, 0.5, 0, 0.5], // cross spokes
];
const FULL = (1 << SEGMENTS.length) - 1;

export type LineOp = "or" | "xor" | "and" | "diff";
const OPS: Record<LineOp | "rdiff", (a: number, b: number) => number> = {
  or: (a, b) => a | b,
  xor: (a, b) => a ^ b,
  and: (a, b) => a & b,
  diff: (a, b) => a & ~b & FULL,
  rdiff: (a, b) => b & ~a & FULL,
};
const OP_TEXT: Record<LineOp, string> = {
  or: "In each row, the third panel combines every line from the first two.",
  xor: "In each row, the third panel keeps only lines that appear in exactly one of the first two; shared lines cancel out.",
  and: "In each row, the third panel keeps only the lines the first two have in common.",
  diff: "In each row, the third panel is the first panel with the second panel's lines removed.",
};

export interface LinesPayload {
  grid: number[]; // 9 bitmasks, index 8 hidden
  answer: number;
  options: number[];
  answerIndex: number;
  op: LineOp;
}

function popcount(x: number) {
  let n = 0;
  while (x) {
    n += x & 1;
    x >>>= 1;
  }
  return n;
}

function randomMask(rng: Rng, k: number): number {
  let m = 0;
  for (const i of rng.shuffle(SEGMENTS.map((_, i) => i)).slice(0, k)) m |= 1 << i;
  return m;
}

export function generateLines(rng: Rng, level: number): { payload: LinesPayload; tags: string[]; explain: string[] } {
  const op: LineOp = level <= 2 ? "or" : level <= 4 ? "xor" : level <= 6 ? (rng.chance(0.5) ? "and" : "xor") : level === 7 ? "diff" : rng.pick(["xor", "diff", "and"] as LineOp[]);
  const density = level <= 3 ? 3 : level <= 6 ? 4 : 5;
  for (let attempt = 0; attempt < 500; attempt++) {
    const grid: number[] = [];
    for (let r = 0; r < 3; r++) {
      let a = randomMask(rng, density);
      let b = randomMask(rng, density);
      if (op === "and" || op === "diff") {
        const shared = randomMask(rng, 2);
        a |= shared;
        b |= shared;
      }
      grid.push(a, b, OPS[op](a, b));
    }
    if (grid.some((m) => m === 0)) continue;
    if (new Set(grid).size < 8) continue;
    // Only the intended operation may explain both complete rows.
    const fitting = (Object.keys(OPS) as (keyof typeof OPS)[]).filter((k) => [0, 1].every((r) => OPS[k](grid[r * 3], grid[r * 3 + 1]) === grid[r * 3 + 2]));
    if (fitting.length !== 1 || fitting[0] !== op) continue;
    const answer = grid[8];
    if (popcount(answer) < 2) continue;
    const opts = new Set<number>([answer]);
    for (const k of Object.keys(OPS) as (keyof typeof OPS)[]) {
      const v = OPS[k](grid[6], grid[7]);
      if (v) opts.add(v);
    }
    let guard = 0;
    while (opts.size < 8 && guard++ < 200) {
      const v = answer ^ (1 << rng.int(0, SEGMENTS.length - 1)) ^ (rng.chance(0.4) ? 1 << rng.int(0, SEGMENTS.length - 1) : 0);
      if (v && v !== answer) opts.add(v);
    }
    const list = [...opts].slice(0, 8);
    if (list.length < 8) continue;
    const options = rng.shuffle(list);
    return {
      payload: { grid, answer, options, answerIndex: options.indexOf(answer), op },
      tags: [`overlay:${op}`],
      explain: [OP_TEXT[op]],
    };
  }
  throw new Error("lines generator failed");
}
