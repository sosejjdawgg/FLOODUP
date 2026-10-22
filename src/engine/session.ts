// Test session: plan, adaptive selection, scoring and the live trajectory.

import { makeRng, hashSeed } from "./rng";
import { buildItem, chooseKind, levelFor, itemSeed, PLANS, SPEED_A, speedTrialB, type TestMode } from "./bank";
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

export function createSession(mode: Session["mode"], seed: number, priorMean = 0, priorSd = 1, planLength = 0): Session {
  return {
    mode,
    seed,
    plan: planLength > 0 ? PLANS[mode].slice(0, planLength) : PLANS[mode],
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

/** A scripted response, used by dev tools (auto-solve) and simulations. */
export function syntheticResponse(item: Item, correct: boolean, skipped = false): RawResponse {
  const observations =
    item.kind === "speed"
      ? item.payload.trials.map((_, i) => ({ a: SPEED_A, b: speedTrialB(Math.min(9, item.level + (correct ? i : 0))), c: 0.25, correct }))
      : undefined;
  return { correct, skipped, observations, events: [{ t: 0, type: skipped ? "skip" : "dev" }], rtMs: 4000, firstActionMs: 1000, revisions: 0, steps: 1 };
}

/** A whole session answered by a simulated person of ability theta (3PL draws). */
export function simulateSession(mode: Session["mode"], theta: number, seed: number): Session {
  let s = createSession(mode, seed);
  const rng = makeRng(hashSeed(seed, "sim"));
  while (!isFinished(s)) {
    const item = nextItem(s)!;
    const p = item.c + (1 - item.c) / (1 + Math.exp(-1.7 * item.a * (theta - item.b)));
    const correct = rng.next() < p;
    const raw = syntheticResponse(item, correct);
    raw.rtMs = 6000 + rng.next() * 30000;
    raw.firstActionMs = 1500 + rng.next() * 4000;
    raw.revisions = rng.int(0, 3);
    raw.events = [{ t: 1200, type: "select" }, { t: Math.round(raw.rtMs * 0.6), type: "select" }, { t: Math.round(raw.rtMs), type: "lock" }];
    s = record(s, item, raw);
  }
  return s;
}
