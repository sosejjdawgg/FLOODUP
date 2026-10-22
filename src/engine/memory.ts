// Spatial span (Corsi-style): tiles light up in order; repeat forwards or backwards.

import type { Rng } from "./rng";

export interface SpanPayload {
  size: number; // grid is size × size
  sequence: number[];
  backward: boolean;
}

const LEVELS: { len: number; size: number; backward: boolean }[] = [
  { len: 3, size: 3, backward: false },
  { len: 4, size: 3, backward: false },
  { len: 5, size: 4, backward: false },
  { len: 4, size: 4, backward: true },
  { len: 6, size: 4, backward: false },
  { len: 5, size: 4, backward: true },
  { len: 7, size: 4, backward: false },
  { len: 6, size: 4, backward: true },
  { len: 8, size: 4, backward: false },
];

export function generateSpan(rng: Rng, level: number) {
  const spec = LEVELS[Math.max(0, Math.min(8, level - 1))];
  const tiles = Array.from({ length: spec.size * spec.size }, (_, i) => i);
  const sequence: number[] = [];
  while (sequence.length < spec.len) {
    const t = rng.pick(tiles);
    if (t !== sequence[sequence.length - 1] && !sequence.includes(t)) sequence.push(t);
  }
  return {
    payload: { size: spec.size, sequence, backward: spec.backward } satisfies SpanPayload,
    tags: [spec.backward ? "span:backward" : "span:forward"],
    explain: [`${spec.len} tiles, recalled ${spec.backward ? "in reverse order" : "in the order shown"}.`],
  };
}

export function spanExpected(p: SpanPayload) {
  return p.backward ? p.sequence.slice().reverse() : p.sequence;
}
