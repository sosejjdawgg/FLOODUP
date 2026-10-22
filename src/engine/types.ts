import type { MatrixPayload, LinesPayload } from "./matrix";
import type { SequencePayload } from "./sequence";
import type { WeightsPayload } from "./weights";
import type { RotationPayload, OrientPayload } from "./spatial";
import type { SpanPayload } from "./memory";
import type { SpeedPayload } from "./speed";

export type Domain = "fluid" | "spatial" | "quant" | "memory" | "speed";
export const DOMAINS: Domain[] = ["fluid", "quant", "spatial", "memory", "speed"];

export const DOMAIN_INFO: Record<Domain, { name: string; short: string; glyph: string; blurb: string }> = {
  fluid: { name: "Fluid Reasoning", short: "Fluid", glyph: "◆", blurb: "Finding the hidden rule in novel patterns." },
  quant: { name: "Quantitative", short: "Quant", glyph: "▲", blurb: "Reasoning with number and balance." },
  spatial: { name: "Visual-Spatial", short: "Spatial", glyph: "■", blurb: "Holding and turning objects in the mind." },
  memory: { name: "Working Memory", short: "Memory", glyph: "●", blurb: "Keeping a sequence alive while you use it." },
  speed: { name: "Processing Speed", short: "Speed", glyph: "✦", blurb: "Fast, accurate visual scanning." },
};

export type ItemKind = "matrix" | "lines" | "sequence" | "weights" | "rotation" | "orient" | "span" | "speed";

interface Base {
  id: string;
  domain: Domain;
  level: number; // 1..9 generator difficulty
  a: number; // IRT discrimination
  b: number; // IRT difficulty (theta scale)
  c: number; // guessing floor
  constructive: boolean;
  tags: string[]; // rule-type tags used by the debrief
  explain: string[]; // human-readable solution rules
  label: string; // short description for item lists
}

export type Item =
  | (Base & { kind: "matrix"; payload: MatrixPayload })
  | (Base & { kind: "lines"; payload: LinesPayload })
  | (Base & { kind: "sequence"; payload: SequencePayload })
  | (Base & { kind: "weights"; payload: WeightsPayload })
  | (Base & { kind: "rotation"; payload: RotationPayload })
  | (Base & { kind: "orient"; payload: OrientPayload })
  | (Base & { kind: "span"; payload: SpanPayload })
  | (Base & { kind: "speed"; payload: SpeedPayload });

export interface TraceEvent {
  t: number; // ms since item shown
  type: string;
  detail?: string;
}

/** One scored observation for the IRT model. Most items yield one; speed blocks yield one per trial. */
export interface Observation {
  a: number;
  b: number;
  c: number;
  correct: boolean;
}

export interface ItemResult {
  item: Item;
  correct: boolean;
  skipped: boolean;
  rtMs: number;
  firstActionMs: number;
  revisions: number;
  steps: number;
  events: TraceEvent[];
  observations: Observation[];
  thetaAfter: number;
  seAfter: number;
}
