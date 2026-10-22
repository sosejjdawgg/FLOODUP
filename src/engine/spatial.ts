// Polycube mental rotation. Pure math: voxel sets, the 24 proper rotations,
// mirror images, and canonical forms used to verify distractors are really different.

import type { Rng } from "./rng";

export type Vec3 = [number, number, number];
export type Mat3 = [number, number, number, number, number, number, number, number, number];

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export function mul(a: Mat3, b: Mat3): Mat3 {
  const o = new Array(9).fill(0) as Mat3;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) o[r * 3 + c] += a[r * 3 + k] * b[k * 3 + c];
  return o;
}

export function apply(m: Mat3, v: Vec3): Vec3 {
  return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
}

export function transpose(m: Mat3): Mat3 {
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

export function axisAngle(axis: Vec3, angle: number): Mat3 {
  const [x, y, z] = axis;
  const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}

const round = (m: Mat3) => m.map((x) => Math.round(x)) as Mat3;

/** All 24 orientation-preserving rotations of the cube. */
export const ROTATIONS: Mat3[] = (() => {
  const gens = [axisAngle([1, 0, 0], Math.PI / 2), axisAngle([0, 1, 0], Math.PI / 2), axisAngle([0, 0, 1], Math.PI / 2)].map(round);
  const seen = new Map<string, Mat3>([[IDENTITY.join(), IDENTITY]]);
  const queue: Mat3[] = [IDENTITY];
  while (queue.length) {
    const m = queue.shift()!;
    for (const g of gens) {
      const n = round(mul(g, m));
      const k = n.join();
      if (!seen.has(k)) {
        seen.set(k, n);
        queue.push(n);
      }
    }
  }
  return [...seen.values()];
})();

export function nearestRotation(m: Mat3): Mat3 {
  let best = IDENTITY;
  let score = -Infinity;
  for (const r of ROTATIONS) {
    let s = 0;
    for (let i = 0; i < 9; i++) s += r[i] * m[i];
    if (s > score) {
      score = s;
      best = r;
    }
  }
  return best;
}

export function sameRotation(a: Mat3, b: Mat3) {
  return a.every((x, i) => Math.abs(x - b[i]) < 1e-6);
}

const key = (v: Vec3) => v.join(",");

export function normalize(cubes: Vec3[]): Vec3[] {
  const min = [0, 1, 2].map((i) => Math.min(...cubes.map((c) => c[i])));
  return cubes.map((c) => [c[0] - min[0], c[1] - min[1], c[2] - min[2]] as Vec3).sort((a, b) => key(a).localeCompare(key(b)));
}

function signature(cubes: Vec3[]) {
  return normalize(cubes).map(key).join("|");
}

/** Canonical form across all 24 rotations — equal iff the shapes are congruent by rotation. */
export function canonical(cubes: Vec3[]): string {
  return ROTATIONS.map((r) => signature(cubes.map((c) => apply(r, c)))).sort()[0];
}

export function mirror(cubes: Vec3[]): Vec3[] {
  return cubes.map(([x, y, z]) => [-x, y, z] as Vec3);
}

export function centered(cubes: Vec3[]): Vec3[] {
  const n = cubes.length;
  const m = [0, 1, 2].map((i) => cubes.reduce((s, c) => s + c[i], 0) / n);
  return cubes.map((c) => [c[0] - m[0], c[1] - m[1], c[2] - m[2]] as Vec3);
}

const DIRS: Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export function randomPolycube(rng: Rng, n: number): Vec3[] {
  // Grow a snake-ish shape with straight arms; keeps it readable while staying 3D.
  for (let attempt = 0; attempt < 200; attempt++) {
    const cubes: Vec3[] = [[0, 0, 0]];
    const has = new Set([key([0, 0, 0])]);
    let dir = rng.pick(DIRS);
    let guard = 0;
    while (cubes.length < n && guard++ < 100) {
      if (rng.chance(0.45)) dir = rng.pick(DIRS);
      const base = rng.chance(0.75) ? cubes[cubes.length - 1] : rng.pick(cubes);
      const next: Vec3 = [base[0] + dir[0], base[1] + dir[1], base[2] + dir[2]];
      if (has.has(key(next))) continue;
      cubes.push(next);
      has.add(key(next));
    }
    if (cubes.length < n) continue;
    const extent = [0, 1, 2].map((i) => new Set(cubes.map((c) => c[i])).size);
    if (extent.filter((e) => e > 1).length < 3) continue; // must be genuinely 3D
    if (canonical(cubes) === canonical(mirror(cubes))) continue; // must be chiral
    return cubes;
  }
  throw new Error("polycube generation failed");
}

export interface RotationPayload {
  target: Vec3[];
  targetRot: Mat3;
  options: { cubes: Vec3[]; rot: Mat3 }[];
  answerIndex: number;
}

/** Multiple choice: which option is the same object? Distractors are mirror images or one-cube edits. */
export function generateRotation(rng: Rng, level: number) {
  const n = Math.min(9, 4 + Math.ceil(level / 2));
  for (let attempt = 0; attempt < 200; attempt++) {
    const shape = randomPolycube(rng, n);
    const canon = canonical(shape);
    const mirrorCanon = canonical(mirror(shape));
    const opts: { cubes: Vec3[]; rot: Mat3; same: boolean }[] = [];
    const randRot = () => rng.pick(ROTATIONS.filter((r) => !sameRotation(r, IDENTITY)));
    opts.push({ cubes: shape, rot: randRot(), same: true });
    const mirrors = level >= 3 ? 2 : 1;
    for (let i = 0; i < mirrors; i++) opts.push({ cubes: mirror(shape), rot: randRot(), same: false });
    let guard = 0;
    while (opts.length < 4 && guard++ < 100) {
      const edited = moveOneCube(rng, shape);
      if (!edited) continue;
      const c = canonical(edited);
      if (c === canon || c === mirrorCanon) continue;
      if (opts.some((o) => canonical(o.cubes) === c)) continue;
      opts.push({ cubes: level >= 5 && rng.chance(0.5) ? mirror(edited) : edited, rot: randRot(), same: false });
    }
    if (opts.length < 4) continue;
    if (opts.filter((o) => canonical(o.cubes) === canon).length !== 1) continue;
    const shuffled = rng.shuffle(opts);
    return {
      payload: {
        target: shape,
        targetRot: rng.pick(ROTATIONS),
        options: shuffled.map(({ cubes, rot }) => ({ cubes, rot })),
        answerIndex: shuffled.findIndex((o) => o.same),
      } satisfies RotationPayload,
      tags: [level >= 3 ? "rotation:mirror-discrimination" : "rotation:basic"],
      explain: ["Only one option can be turned to match the target exactly. The others are mirror images or have a cube moved — no rotation fixes those."],
    };
  }
  throw new Error("rotation generator failed");
}

function moveOneCube(rng: Rng, cubes: Vec3[]): Vec3[] | null {
  const idx = rng.int(0, cubes.length - 1);
  const rest = cubes.filter((_, i) => i !== idx);
  if (!connected(rest)) return null;
  const has = new Set(rest.map(key));
  const spots: Vec3[] = [];
  for (const c of rest) for (const d of DIRS) {
    const p: Vec3 = [c[0] + d[0], c[1] + d[1], c[2] + d[2]];
    if (!has.has(key(p)) && key(p) !== key(cubes[idx])) spots.push(p);
  }
  if (!spots.length) return null;
  return [...rest, rng.pick(spots)];
}

function connected(cubes: Vec3[]) {
  if (!cubes.length) return true;
  const has = new Set(cubes.map(key));
  const seen = new Set([key(cubes[0])]);
  const stack = [cubes[0]];
  while (stack.length) {
    const c = stack.pop()!;
    for (const d of DIRS) {
      const k = key([c[0] + d[0], c[1] + d[1], c[2] + d[2]]);
      if (has.has(k) && !seen.has(k)) {
        seen.add(k);
        stack.push([c[0] + d[0], c[1] + d[1], c[2] + d[2]]);
      }
    }
  }
  return seen.size === cubes.length;
}

export interface OrientPayload {
  cubes: Vec3[];
  targetRot: Mat3;
  startRot: Mat3;
  minMoves: number;
}

/** Quarter-turn moves available to the user, expressed in view space. */
export const MOVES: Record<string, Mat3> = {
  left: round(axisAngle([0, 1, 0], -Math.PI / 2)),
  right: round(axisAngle([0, 1, 0], Math.PI / 2)),
  up: round(axisAngle([1, 0, 0], -Math.PI / 2)),
  down: round(axisAngle([1, 0, 0], Math.PI / 2)),
  cw: round(axisAngle([0, 0, 1], Math.PI / 2)),
  ccw: round(axisAngle([0, 0, 1], -Math.PI / 2)),
};

/** Breadth-first distance between orientations using the quarter-turn moves. */
export function moveDistance(from: Mat3, to: Mat3): number {
  const seen = new Set([from.join()]);
  let frontier = [from];
  for (let d = 0; d < 8; d++) {
    if (frontier.some((m) => sameRotation(m, to))) return d;
    const next: Mat3[] = [];
    for (const m of frontier) for (const mv of Object.values(MOVES)) {
      const n = round(mul(mv, m));
      if (!seen.has(n.join())) {
        seen.add(n.join());
        next.push(n);
      }
    }
    frontier = next;
  }
  return 8;
}

/** Orientation matches when the rotated voxel sets coincide (handles any self-symmetry). */
export function orientationMatches(cubes: Vec3[], a: Mat3, b: Mat3) {
  return signature(cubes.map((c) => apply(a, c))) === signature(cubes.map((c) => apply(b, c)));
}

export function generateOrient(rng: Rng, level: number) {
  const n = Math.min(8, 4 + Math.floor(level / 3));
  const wantMoves = level <= 3 ? 1 : level <= 6 ? 2 : 3;
  for (let attempt = 0; attempt < 200; attempt++) {
    const cubes = randomPolycube(rng, n);
    const targetRot = rng.pick(ROTATIONS);
    const startRot = rng.pick(ROTATIONS);
    const d = moveDistance(startRot, targetRot);
    if (d !== wantMoves || orientationMatches(cubes, startRot, targetRot)) continue;
    return {
      payload: { cubes, targetRot, startRot, minMoves: d } satisfies OrientPayload,
      tags: [`orient:${wantMoves}-turn`],
      explain: [`The target was reachable in ${d} quarter-turn${d > 1 ? "s" : ""}.`],
    };
  }
  throw new Error("orient generator failed");
}
