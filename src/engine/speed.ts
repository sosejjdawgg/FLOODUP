// Symbol search: is either target symbol present in the search row? Each trial
// has a deadline; the deadline tightens or relaxes adaptively within the block.

import type { Rng } from "./rng";

export const GLYPHS = ["⊕", "⊗", "⊞", "⊟", "⊠", "⋈", "⧖", "⧗", "⌘", "⌬", "⍟", "⎔", "⏃", "⏄", "⊿", "⋔", "⊛", "⊘", "⊜", "⧉"];

export interface SpeedTrial {
  targets: string[];
  row: string[];
  present: boolean;
}

export interface SpeedPayload {
  trials: SpeedTrial[];
  startLevel: number;
}

export function generateSpeed(rng: Rng, level: number, n = 8) {
  const trials: SpeedTrial[] = [];
  for (let i = 0; i < n; i++) {
    const pool = rng.shuffle(GLYPHS);
    const targets = pool.slice(0, 2);
    const present = rng.chance(0.5);
    // Distractors favour look-alike glyphs to keep it honest.
    const row = pool.slice(2, 7);
    if (present) row[rng.int(0, row.length - 1)] = rng.pick(targets);
    trials.push({ targets, row, present });
  }
  return {
    payload: { trials, startLevel: level } satisfies SpeedPayload,
    tags: ["speed:symbol-search"],
    explain: ["Answer before the ring closes. The deadline tightens as you get faster."],
  };
}

/** Per-trial deadline in ms for a speed level 1..9. */
export function deadlineFor(level: number) {
  return Math.round(4200 * Math.pow(0.84, Math.max(1, Math.min(9, level)) - 1));
}
