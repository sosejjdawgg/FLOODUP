// Number-series generator. A verifier fits every rule family it knows to the
// visible terms and rejects the item unless all fitting families agree on one answer.

import type { Rng } from "./rng";

export interface SequencePayload {
  terms: number[];
  answer: number;
  options: number[];
  answerIndex: number;
}

type Family = { name: string; predict: (t: number[]) => number | null };

const isInt = (x: number) => Number.isFinite(x) && Math.abs(x - Math.round(x)) < 1e-9;

export const FAMILIES: Family[] = [
  {
    name: "arithmetic",
    predict: (t) => {
      const d = t[1] - t[0];
      for (let i = 2; i < t.length; i++) if (t[i] - t[i - 1] !== d) return null;
      return t[t.length - 1] + d;
    },
  },
  {
    name: "geometric",
    predict: (t) => {
      if (t[0] === 0) return null;
      const r = t[1] / t[0];
      for (let i = 2; i < t.length; i++) if (Math.abs(t[i] - t[i - 1] * r) > 1e-9) return null;
      const n = t[t.length - 1] * r;
      return isInt(n) ? Math.round(n) : null;
    },
  },
  {
    name: "second-order",
    predict: (t) => {
      const d = t.slice(1).map((x, i) => x - t[i]);
      const dd = d[1] - d[0];
      for (let i = 2; i < d.length; i++) if (d[i] - d[i - 1] !== dd) return null;
      return t[t.length - 1] + d[d.length - 1] + dd;
    },
  },
  {
    name: "fibonacci",
    predict: (t) => {
      for (let i = 2; i < t.length; i++) if (t[i] !== t[i - 1] + t[i - 2]) return null;
      return t[t.length - 1] + t[t.length - 2];
    },
  },
  {
    name: "interleaved",
    predict: (t) => {
      if (t.length < 5) return null;
      const even = t.filter((_, i) => i % 2 === 0);
      const odd = t.filter((_, i) => i % 2 === 1);
      const de = even[1] - even[0];
      const dodd = odd[1] - odd[0];
      if (even.some((x, i) => i > 0 && x - even[i - 1] !== de)) return null;
      if (odd.some((x, i) => i > 0 && x - odd[i - 1] !== dodd)) return null;
      return t.length % 2 === 0 ? even[even.length - 1] + de : odd[odd.length - 1] + dodd;
    },
  },
  {
    name: "affine",
    predict: (t) => {
      // t[n] = a·t[n-1] + b, solved from the first three terms
      const den = t[1] - t[0];
      if (den === 0) return null;
      const a = (t[2] - t[1]) / den;
      const b = t[1] - a * t[0];
      if (!isInt(a) || !isInt(b) || a === 1 || a === 0) return null;
      for (let i = 3; i < t.length; i++) if (t[i] !== a * t[i - 1] + b) return null;
      return a * t[t.length - 1] + b;
    },
  },
  {
    name: "alternating-ops",
    predict: (t) => {
      // Alternates "+p" and "×q" (either order)
      if (t.length < 5) return null;
      for (const startAdd of [true, false]) {
        let p: number | null = null;
        let q: number | null = null;
        let ok = true;
        for (let i = 1; i < t.length && ok; i++) {
          const add = (i % 2 === 1) === startAdd;
          if (add) {
            const v = t[i] - t[i - 1];
            if (p === null) p = v;
            else if (p !== v) ok = false;
          } else {
            if (t[i - 1] === 0) ok = false;
            else {
              const v = t[i] / t[i - 1];
              if (q === null) q = v;
              else if (Math.abs(q - v) > 1e-9) ok = false;
            }
          }
        }
        if (ok && p !== null && q !== null && q !== 1 && p !== 0) {
          const add = (t.length % 2 === 1) === startAdd;
          const n = add ? t[t.length - 1] + p : t[t.length - 1] * q;
          if (isInt(n)) return Math.round(n);
        }
      }
      return null;
    },
  },
];

export function fittingPredictions(terms: number[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const f of FAMILIES) {
    const p = f.predict(terms);
    if (p !== null) out.set(f.name, p);
  }
  return out;
}

export function verifySequence(terms: number[], answer: number): boolean {
  const preds = [...fittingPredictions(terms).values()];
  return preds.length > 0 && preds.every((p) => p === answer);
}

interface Built {
  terms: number[];
  next: number;
  tag: string;
  explain: string;
}

function build(rng: Rng, level: number): Built {
  const len = level <= 3 ? 5 : 6;
  const gen = (first: number, f: (x: number, i: number, arr: number[]) => number) => {
    const arr = [first];
    for (let i = 1; i <= len; i++) arr.push(f(arr[i - 1], i, arr));
    return arr;
  };
  switch (level) {
    case 1: {
      const d = rng.int(2, 5);
      const s = gen(rng.int(1, 9), (x) => x + d);
      return { terms: s.slice(0, len), next: s[len], tag: "series:arithmetic", explain: `Add ${d} each step.` };
    }
    case 2: {
      const d = rng.pick([-3, -4, -6, -7, 6, 7, 8, 9, 11]);
      const s = gen(d < 0 ? rng.int(40, 60) : rng.int(2, 15), (x) => x + d);
      return { terms: s.slice(0, len), next: s[len], tag: "series:arithmetic", explain: `${d < 0 ? "Subtract" : "Add"} ${Math.abs(d)} each step.` };
    }
    case 3: {
      const r = rng.pick([2, 3]);
      const s = gen(rng.int(1, 3), (x) => x * r);
      return { terms: s.slice(0, len), next: s[len], tag: "series:geometric", explain: `Multiply by ${r} each step.` };
    }
    case 4: {
      const a = rng.int(1, 9), da = rng.pick([2, 3, 5]);
      const b = rng.int(10, 30), db = rng.pick([-1, -2, -3, 4]);
      const all = Array.from({ length: len + 1 }, (_, i) => (i % 2 === 0 ? a + da * (i / 2) : b + db * ((i - 1) / 2)));
      return {
        terms: all.slice(0, len), next: all[len], tag: "series:interleaved",
        explain: `Two series are woven together: every other number ${da > 0 ? "adds" : "subtracts"} ${Math.abs(da)}, the others ${db > 0 ? "add" : "subtract"} ${Math.abs(db)}.`,
      };
    }
    case 5: {
      const d0 = rng.int(1, 4), dd = rng.pick([1, 2, 3]);
      let d = d0;
      const s = gen(rng.int(1, 10), (x) => {
        const v = x + d;
        d += dd;
        return v;
      });
      return { terms: s.slice(0, len), next: s[len], tag: "series:second-order", explain: `The gap grows by ${dd} each step (+${d0}, +${d0 + dd}, +${d0 + 2 * dd}, …).` };
    }
    case 6: {
      const a = rng.int(1, 4), b = rng.int(2, 6);
      const s = [a, b];
      while (s.length < len + 1) s.push(s[s.length - 1] + s[s.length - 2]);
      return { terms: s.slice(0, len), next: s[len], tag: "series:fibonacci", explain: "Each number is the sum of the two before it." };
    }
    case 7: {
      const m = rng.pick([2, 3]), k = rng.pick([1, -1, 2, 3]);
      const s = gen(rng.int(1, 4), (x) => x * m + k);
      return { terms: s.slice(0, len), next: s[len], tag: "series:compound", explain: `Multiply by ${m}, then ${k > 0 ? "add" : "subtract"} ${Math.abs(k)}.` };
    }
    case 8: {
      const p = rng.int(1, 5), q = rng.pick([2, 3]);
      const startAdd = rng.chance(0.5);
      const s = gen(rng.int(1, 5), (x, i) => ((i % 2 === 1) === startAdd ? x + p : x * q));
      return {
        terms: s.slice(0, len), next: s[len], tag: "series:alternating-ops",
        explain: `Operations alternate: ${startAdd ? `+${p}, then ×${q}` : `×${q}, then +${p}`}, repeating.`,
      };
    }
    default: {
      const dd = rng.pick([2, 3]), d0 = rng.pick([-6, -4, 1, 2]);
      let d = d0;
      const s = gen(rng.int(20, 40), (x) => {
        const v = x + d;
        d = d * dd;
        return v;
      });
      return {
        terms: s.slice(0, len), next: s[len], tag: "series:geometric-gaps",
        explain: `The gap itself multiplies by ${dd} each step (${d0}, ${d0 * dd}, ${d0 * dd * dd}, …).`,
      };
    }
  }
}

export function generateSequence(rng: Rng, level: number) {
  const lv = Math.max(1, Math.min(9, level));
  for (let attempt = 0; attempt < 300; attempt++) {
    const b = build(rng, lv);
    if (Math.max(...b.terms.map(Math.abs), Math.abs(b.next)) > 999) continue;
    // Level 9's "gaps multiply" isn't one of the families, so the verifier only
    // needs to confirm no simpler family offers a different answer.
    const preds = [...fittingPredictions(b.terms).values()];
    if (lv === 9 ? preds.some((p) => p !== b.next) : !verifySequence(b.terms, b.next)) continue;
    const opts = new Set<number>([b.next]);
    for (const p of distractors(b, rng)) if (opts.size < 4 && p !== b.next) opts.add(p);
    while (opts.size < 4) opts.add(b.next + rng.pick([-3, -2, -1, 1, 2, 3, 5, -5]));
    const options = rng.shuffle([...opts]);
    return {
      payload: { terms: b.terms, answer: b.next, options, answerIndex: options.indexOf(b.next) } satisfies SequencePayload,
      tags: [b.tag],
      explain: [b.explain],
    };
  }
  throw new Error("sequence generator failed");
}

function distractors(b: Built, rng: Rng): number[] {
  const t = b.terms;
  const last = t[t.length - 1];
  const d = last - t[t.length - 2];
  return rng.shuffle([last + d, last + d + 1, last + d - 1, last * 2, b.next + (b.next - last), b.next - 1, b.next + 2]);
}
