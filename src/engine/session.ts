// Test session: plan, adaptive selection, scoring and the live trajectory.

import { makeRng, hashSeed } from "./rng";
import { buildItem, chooseKind, levelFor, itemSeed, PLANS, type TestMode } from "./bank";
import { eap, type Estimate } from "./irt";
import { styleFor, type SessionStyle } from "./style";
import { DOMAINS, type Domain, type Item, type ItemResult, type Observation, type TraceEvent } from "./types";

export interface Session {
  mode: Exclude<TestMode, "practice">;
  seed: number;
  plan: Domain[];
  style: SessionStyle;
  results: ItemResult[];
  trajectory: Estimate[];
  priorMean: number;
  priorSd: number;
  startedAt: number;
}

export function createSession(mode: Session["mode"], seed: number, priorMean = 0, priorSd = 1): Session {
  return {
    mode,
    seed,
    plan: PLANS[mode],
    style: styleFor(seed),
    results: [],
    trajectory: [{ theta: priorMean, se: priorSd }],
    priorMean,
    priorSd,
    startedAt: Date.now(),
  };
}

export function allObservations(s: Session): Observation[] {
  return s.results.flatMap((r) => r.observations);
}

export function currentEstimate(s: Session): Estimate {
  return s.trajectory[s.trajectory.length - 1];
}

export function domainObservations(s: Session, d: Domain) {
  return s.results.filter((r) => r.item.domain === d).flatMap((r) => r.observations);
}

/** Domain estimate: shrunk toward the overall estimate, since a domain has only a few items. */
export function domainEstimate(s: Session, d: Domain, overall = currentEstimate(s)): (Estimate & { n: number }) | null {
  const obs = domainObservations(s, d);
  if (!obs.length) return null;
  return { ...eap(obs, overall.theta, 0.85), n: s.results.filter((r) => r.item.domain === d).length };
}

export function allDomainEstimates(s: Session) {
  const overall = currentEstimate(s);
  return Object.fromEntries(DOMAINS.map((d) => [d, domainEstimate(s, d, overall)])) as Record<Domain, (Estimate & { n: number }) | null>;
}

export function isFinished(s: Session) {
  return s.results.length >= s.plan.length;
}

export function nextItem(s: Session): Item | null {
  if (isFinished(s)) return null;
  const index = s.results.length;
  const domain = s.plan[index];
  const rng = makeRng(hashSeed(s.seed, "choose", index));
  const { kind, constructive } = chooseKind(domain, rng, s.results.map((r) => r.item.kind));
  // Blend overall ability with what we already know about this domain.
  const overall = currentEstimate(s);
  const dom = domainEstimate(s, domain, overall);
  const target = dom ? 0.5 * overall.theta + 0.5 * dom.theta : overall.theta - 0.3;
  const level = levelFor(kind, target, constructive, rng);
  // Generators retry internally; if one still gives up, re-roll the seed rather than stall the test.
  for (let attempt = 0; ; attempt++) {
    try {
      return buildItem(kind, level, constructive, itemSeed(s.seed, index) + attempt * 7919);
    } catch (e) {
      if (attempt > 5) throw e;
    }
  }
}

export interface RawResponse {
  correct: boolean;
  skipped?: boolean;
  events: TraceEvent[];
  rtMs: number;
  firstActionMs: number;
  revisions: number;
  steps: number;
  observations?: Observation[]; // speed blocks supply their own per-trial observations
}

export function record(s: Session, item: Item, raw: RawResponse): Session {
  const observations = raw.observations ?? [{ a: item.a, b: item.b, c: item.c, correct: raw.correct }];
  const draft: ItemResult = {
    item,
    correct: raw.correct,
    skipped: !!raw.skipped,
    rtMs: raw.rtMs,
    firstActionMs: raw.firstActionMs,
    revisions: raw.revisions,
    steps: raw.steps,
    events: raw.events,
    observations,
    thetaAfter: 0,
    seAfter: 0,
  };
  const results = [...s.results, draft];
  const est = eap(results.flatMap((r) => r.observations), s.priorMean, s.priorSd);
  draft.thetaAfter = est.theta;
  draft.seAfter = est.se;
  return { ...s, results, trajectory: [...s.trajectory, est] };
}
