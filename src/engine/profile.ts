// Turns a finished session into an explainable profile: contributions,
// decision style, rule-type strengths/weaknesses and a targeted practice set.

import { buildItem, levelFor } from "./bank";
import { information, prob, toIQ, percentile } from "./irt";
import { hashSeed, makeRng } from "./rng";
import { allDomainEstimates, currentEstimate, type Session } from "./session";
import { DOMAINS, DOMAIN_INFO, type Domain, type Item, type ItemKind, type ItemResult } from "./types";

export const TAG_NAMES: Record<string, string> = {
  "progression:count": "counting progressions",
  "distribution:count": "count distributions",
  "distribution:shape": "shape distributions",
  "progression:rotation": "rotation progressions",
  "distribution:rotation": "orientation distributions",
  "distribution:fill": "fill distributions",
  "progression:size": "size progressions",
  "distribution:size": "size distributions",
  "rules:1": "single-rule matrices",
  "rules:2": "two-rule matrices",
  "rules:3": "three-rule matrices",
  "rules:4": "four-rule matrices",
  "rules:5": "five-rule matrices",
  "overlay:or": "line overlays (OR)",
  "overlay:xor": "line overlays (XOR)",
  "overlay:and": "line overlays (AND)",
  "overlay:diff": "line subtraction",
  "series:arithmetic": "arithmetic series",
  "series:geometric": "geometric series",
  "series:interleaved": "interleaved series",
  "series:second-order": "growing-gap series",
  "series:fibonacci": "recursive series",
  "series:compound": "compound-operation series",
  "series:alternating-ops": "alternating-operation series",
  "series:geometric-gaps": "multiplying-gap series",
  "weights:2-shapes": "two-shape balances",
  "weights:3-shapes": "three-shape balances",
  "weights:4-shapes": "four-shape balances",
  "rotation:basic": "mental rotation",
  "rotation:mirror-discrimination": "mirror-image discrimination",
  "orient:1-turn": "one-turn orientation",
  "orient:2-turn": "two-turn orientation",
  "orient:3-turn": "three-turn orientation",
  "span:forward": "forward span",
  "span:backward": "backward span",
  "speed:symbol-search": "symbol search",
};

export const tagName = (t: string) => TAG_NAMES[t] ?? t;

export interface Contribution {
  result: ItemResult;
  weight: number; // share of the domain's information
  push: number; // >0 pulled the estimate up, <0 down
  expected: number; // P(correct) at the final estimate
}

export function contributions(s: Session): Record<Domain, Contribution[]> {
  const est = allDomainEstimates(s);
  const out = {} as Record<Domain, Contribution[]>;
  for (const d of DOMAINS) {
    const theta = est[d]?.theta ?? currentEstimate(s).theta;
    const rows = s.results.filter((r) => r.item.domain === d).map((r) => {
      const info = r.observations.reduce((acc, o) => acc + information(theta, o), 0);
      const exp = r.observations.reduce((acc, o) => acc + prob(theta, o), 0) / r.observations.length;
      const obs = r.observations.filter((o) => o.correct).length / r.observations.length;
      return { result: r, weight: info, push: obs - exp, expected: exp };
    });
    const total = rows.reduce((acc, r) => acc + r.weight, 0) || 1;
    out[d] = rows.map((r) => ({ ...r, weight: r.weight / total })).sort((a, b) => b.weight - a.weight);
  }
  return out;
}

/** Typical solve time for an unhurried adult, used to describe pace. */
const PACE_NORM: Partial<Record<ItemKind, number>> = { matrix: 24000, lines: 20000, sequence: 17000, weights: 32000, rotation: 14000, orient: 18000 };

export interface DecisionStyle {
  persona: string;
  summary: string;
  pace: number; // <1 faster than typical, >1 slower
  revisionsPerItem: number;
  firstActionSec: number;
  slipRate: number; // errors on items easier than ability
  stretchRate: number; // successes on items harder than ability
  constructiveAccuracy: number | null;
  choiceAccuracy: number | null;
}

function median(xs: number[]) {
  if (!xs.length) return 0;
  const s = xs.slice().sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

export function decisionStyle(s: Session): DecisionStyle {
  const theta = currentEstimate(s).theta;
  const timed = s.results.filter((r) => PACE_NORM[r.item.kind] && !r.skipped);
  const pace = timed.length ? median(timed.map((r) => r.rtMs / PACE_NORM[r.item.kind]!)) : 1;
  const nonSpeed = s.results.filter((r) => r.item.kind !== "speed");
  const revisionsPerItem = nonSpeed.length ? nonSpeed.reduce((a, r) => a + r.revisions, 0) / nonSpeed.length : 0;
  const firstActionSec = median(nonSpeed.filter((r) => r.item.kind !== "span").map((r) => r.firstActionMs)) / 1000;
  const easy = nonSpeed.filter((r) => r.item.b < theta - 0.3);
  const hard = nonSpeed.filter((r) => r.item.b > theta + 0.3);
  const slipRate = easy.length ? easy.filter((r) => !r.correct).length / easy.length : 0;
  const stretchRate = hard.length ? hard.filter((r) => r.correct).length / hard.length : 0;
  const acc = (rs: ItemResult[]) => (rs.length ? rs.filter((r) => r.correct).length / rs.length : null);
  const constructiveAccuracy = acc(nonSpeed.filter((r) => r.item.constructive));
  const choiceAccuracy = acc(nonSpeed.filter((r) => !r.item.constructive));

  const fast = pace < 0.75;
  const slow = pace > 1.3;
  const revises = revisionsPerItem > 1.2;
  const precise = slipRate < 0.2;
  let persona: string;
  let summary: string;
  if (fast && precise) {
    persona = "The Sprinter";
    summary = "Fast and accurate: you lock onto rules quickly and rarely trip on easier items.";
  } else if (fast) {
    persona = "The Pathfinder";
    summary = "Fast but sometimes inconsistent: speed occasionally costs you points on items within your reach.";
  } else if (slow && precise) {
    persona = "The Architect";
    summary = "Deliberate and precise: you take your time, verify, and convert that care into accuracy.";
  } else if (revises) {
    persona = "The Explorer";
    summary = "Iterative: you try ideas, revise, and converge — process data shows real hypothesis testing.";
  } else if (slow) {
    persona = "The Analyst";
    summary = "Careful and methodical, with a few slips on items that should have been comfortable.";
  } else {
    persona = "The Navigator";
    summary = "Balanced pace and accuracy, adapting smoothly as difficulty climbs.";
  }
  return { persona, summary, pace, revisionsPerItem, firstActionSec, slipRate, stretchRate, constructiveAccuracy, choiceAccuracy };
}

export interface TagStat {
  tag: string;
  n: number;
  observed: number;
  expected: number;
  delta: number; // observed − expected
}

export function tagStats(s: Session): TagStat[] {
  const est = allDomainEstimates(s);
  const map = new Map<string, TagStat>();
  for (const r of s.results) {
    if (r.item.kind === "speed") continue;
    const theta = est[r.item.domain]?.theta ?? currentEstimate(s).theta;
    const p = prob(theta, r.item);
    for (const tag of r.item.tags) {
      const st = map.get(tag) ?? { tag, n: 0, observed: 0, expected: 0, delta: 0 };
      st.n++;
      st.observed += r.correct ? 1 : 0;
      st.expected += p;
      st.delta = st.observed - st.expected;
      map.set(tag, st);
    }
  }
  return [...map.values()].sort((a, b) => a.delta - b.delta);
}

/** Rule combinations (pairs of tags on the same item) that went wrong more than once. */
export function weakCombos(s: Session) {
  const counts = new Map<string, { miss: number; n: number }>();
  for (const r of s.results) {
    const rules = r.item.tags.filter((t) => !t.startsWith("rules:"));
    for (let i = 0; i < rules.length; i++)
      for (let j = i + 1; j < rules.length; j++) {
        const k = [rules[i], rules[j]].sort().join(" + ");
        const c = counts.get(k) ?? { miss: 0, n: 0 };
        c.n++;
        if (!r.correct) c.miss++;
        counts.set(k, c);
      }
  }
  return [...counts.entries()].filter(([, c]) => c.miss >= 1 && c.miss / c.n >= 0.5).map(([k, c]) => ({ combo: k, ...c }));
}

export interface Scores {
  iq: number;
  ciLow: number;
  ciHigh: number;
  percentile: number;
  domains: Record<Domain, { iq: number; ciLow: number; ciHigh: number; n: number } | null>;
}

export function scores(s: Session): Scores {
  const est = currentEstimate(s);
  const d = allDomainEstimates(s);
  return {
    iq: Math.round(toIQ(est.theta)),
    ciLow: Math.round(toIQ(est.theta - 1.96 * est.se)),
    ciHigh: Math.round(toIQ(est.theta + 1.96 * est.se)),
    percentile: percentile(est.theta),
    domains: Object.fromEntries(
      DOMAINS.map((k) => {
        const e = d[k];
        return [k, e ? { iq: Math.round(toIQ(e.theta)), ciLow: Math.round(toIQ(e.theta - 1.96 * e.se)), ciHigh: Math.round(toIQ(e.theta + 1.96 * e.se)), n: e.n } : null];
      }),
    ) as Scores["domains"],
  };
}

/** Local analyst: plain-language findings that work offline (Claude can go deeper). */
export function localInsights(s: Session): string[] {
  const out: string[] = [];
  const stats = tagStats(s);
  const weak = stats.filter((t) => t.delta <= -0.5).slice(0, 3);
  const strong = stats.filter((t) => t.delta >= 0.5).sort((a, b) => b.delta - a.delta).slice(0, 2);
  const combos = weakCombos(s);
  const style = decisionStyle(s);
  const sc = scores(s);

  const ranked = DOMAINS.filter((d) => sc.domains[d]).sort((a, b) => sc.domains[b]!.iq - sc.domains[a]!.iq);
  if (ranked.length >= 2) {
    const top = ranked[0], bottom = ranked[ranked.length - 1];
    const gap = sc.domains[top]!.iq - sc.domains[bottom]!.iq;
    out.push(
      gap >= 12
        ? `Your clearest strength is ${DOMAIN_INFO[top].name.toLowerCase()}; ${DOMAIN_INFO[bottom].name.toLowerCase()} sits about ${gap} points lower — a real but trainable gap.`
        : `Your profile is even: domains sit within ${gap} points of each other, so the overall score represents you well.`,
    );
  }
  for (const w of weak) out.push(`You missed more ${tagName(w.tag)} than your overall level predicts (${w.observed}/${w.n} correct vs ~${w.expected.toFixed(1)} expected).`);
  if (combos.length) out.push(`Rules get harder for you in combination: ${combos.slice(0, 2).map((c) => c.combo.split(" + ").map(tagName).join(" + ")).join("; ")}.`);
  for (const t of strong) out.push(`You outperformed expectations on ${tagName(t.tag)} (${t.observed}/${t.n}).`);
  if (style.constructiveAccuracy !== null && style.choiceAccuracy !== null && Math.abs(style.constructiveAccuracy - style.choiceAccuracy) >= 0.25)
    out.push(
      style.constructiveAccuracy > style.choiceAccuracy
        ? "You were more accurate when building answers than when choosing them — options may be pulling you toward near-misses."
        : "You were more accurate choosing than building — the options help you check your rule, so practise stating the full rule before you start.",
    );
  if (style.slipRate >= 0.3) out.push("Several misses came on items below your level. A 3-second final check before locking in would likely recover points.");
  if (style.revisionsPerItem > 1.5) out.push("You revise a lot. That works for you when it ends in a correct answer; try forming the complete rule before your first move to save time.");
  return out;
}

/** Up to five fresh, verified practice items aimed at the weakest rule types. */
export function practiceSet(s: Session, seed: number): Item[] {
  const theta = currentEstimate(s).theta - 0.4;
  const weak = tagStats(s).filter((t) => t.delta < 0).map((t) => t.tag);
  const targets = weak.length ? weak : ["rules:2", "series:second-order", "rotation:mirror-discrimination"];
  const kindForTag = (t: string): ItemKind =>
    t.startsWith("overlay") ? "lines" : t.startsWith("series") ? "sequence" : t.startsWith("weights") ? "weights" : t.startsWith("rotation") ? "rotation" : t.startsWith("orient") ? "orient" : t.startsWith("span") ? "span" : t.startsWith("speed") ? "speed" : "matrix";
  const items: Item[] = [];
  let k = 0;
  while (items.length < 5 && k < 5 * targets.length + 5) {
    const tag = targets[k % targets.length];
    const kind = kindForTag(tag);
    if (kind === "speed") {
      k++;
      continue;
    }
    const rng = makeRng(hashSeed(seed, "practice", k));
    const constructive = kind === "weights" || kind === "orient" || kind === "span" || rng.chance(0.4);
    let found: Item | null = null;
    for (let tries = 0; tries < 60 && !found; tries++) {
      const level = levelFor(kind, theta + (tries > 30 ? 0.6 : 0), constructive, rng);
      const item = buildItem(kind, level, constructive, hashSeed(seed, "practice", k, tries));
      if (item.tags.includes(tag) || tries > 50) found = item;
    }
    if (found) items.push(found);
    k++;
  }
  return items;
}
