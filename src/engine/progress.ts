// Player progression: XP rewards and Pip's evolution stages.

export const XP = {
  fullTest: 120,
  quickTest: 70,
  pulse: 40,
  practiceCorrect: 10,
  wordFirst: 8,
  wordReplay: 2,
  lessonBase: 30,
  lessonStar: 10,
};

export interface Stage {
  name: string;
  min: number;
  blurb: string;
}

export const STAGES: Stage[] = [
  { name: "Egg", min: 0, blurb: "Something is stirring inside…" },
  { name: "Pip", min: 60, blurb: "Hatched! Curious about every pattern." },
  { name: "Glow Pip", min: 250, blurb: "Glowing with a growing spark of insight." },
  { name: "Sage Pip", min: 600, blurb: "Wise in the ways of rules and rows." },
  { name: "Astral Pip", min: 1200, blurb: "Fully evolved. Patterns bend to its will." },
];

export function stageOf(xp: number): number {
  let s = 0;
  STAGES.forEach((st, i) => {
    if (xp >= st.min) s = i;
  });
  return s;
}

/** Progress (0..1) toward the next stage, plus the XP numbers to show. */
export function stageProgress(xp: number) {
  const s = stageOf(xp);
  const cur = STAGES[s];
  const next = STAGES[s + 1];
  if (!next) return { stage: s, frac: 1, into: xp - cur.min, span: 0, next: null as Stage | null };
  return { stage: s, frac: (xp - cur.min) / (next.min - cur.min), into: xp - cur.min, span: next.min - cur.min, next };
}

/** Level is a finer-grained number than stage, so every reward visibly moves something. */
export function levelOf(xp: number) {
  return 1 + Math.floor(Math.sqrt(xp / 15));
}
