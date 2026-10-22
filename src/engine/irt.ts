// 3PL item response model with grid-based EAP estimation.

import type { Observation } from "./types";

const GRID: number[] = Array.from({ length: 161 }, (_, i) => -4 + i * 0.05);

export function prob(theta: number, o: Pick<Observation, "a" | "b" | "c">) {
  return o.c + (1 - o.c) / (1 + Math.exp(-1.7 * o.a * (theta - o.b)));
}

export interface Estimate {
  theta: number;
  se: number;
}

export function eap(obs: Observation[], priorMean = 0, priorSd = 1): Estimate {
  const logPost = GRID.map((t) => {
    let lp = -0.5 * ((t - priorMean) / priorSd) ** 2;
    for (const o of obs) {
      const p = Math.min(1 - 1e-9, Math.max(1e-9, prob(t, o)));
      lp += o.correct ? Math.log(p) : Math.log(1 - p);
    }
    return lp;
  });
  const max = Math.max(...logPost);
  const w = logPost.map((lp) => Math.exp(lp - max));
  const z = w.reduce((s, x) => s + x, 0);
  const theta = GRID.reduce((s, t, i) => s + t * w[i], 0) / z;
  const variance = GRID.reduce((s, t, i) => s + (t - theta) ** 2 * w[i], 0) / z;
  return { theta, se: Math.sqrt(variance) };
}

/** Fisher information of a 3PL item at theta. */
export function information(theta: number, o: Pick<Observation, "a" | "b" | "c">) {
  const p = prob(theta, o);
  const q = 1 - p;
  const k = 1.7 * o.a;
  return (k * k * q * (p - o.c) ** 2) / (p * (1 - o.c) ** 2);
}

export const toIQ = (theta: number) => 100 + 15 * theta;

export function percentile(theta: number) {
  // Abramowitz–Stegun approximation of the normal CDF
  const x = theta / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return 50 * (1 + Math.sign(x) * y);
}
