// Session-unique visual language. Rules never change; only the material does.

import { makeRng } from "./rng";

export interface SessionStyle {
  name: string;
  hue: number;
  accent: string;
  accent2: string;
  accent3: string;
  ink: string;
  glow: string;
  stroke: number;
  corner: number; // shape corner rounding
  pattern: "dots" | "grid" | "waves" | "stars";
  material: "glass" | "clay" | "neon";
}

const MATERIALS = ["glass", "clay", "neon"] as const;
const PATTERNS = ["dots", "grid", "waves", "stars"] as const;
const NAMES: Record<string, string[]> = {
  glass: ["Lagoon", "Glacier", "Prism", "Halo"],
  clay: ["Ember", "Meadow", "Tangerine", "Pebble"],
  neon: ["Arcade", "Nebula", "Voltage", "Aurora"],
};

export function styleFor(seed: number): SessionStyle {
  const rng = makeRng(seed ^ 0x51ab);
  const material = rng.pick(MATERIALS);
  const hue = rng.int(0, 359);
  const sat = material === "clay" ? 70 : material === "neon" ? 95 : 85;
  const light = material === "clay" ? 64 : 66;
  return {
    name: `${rng.pick(NAMES[material])} ${material[0].toUpperCase()}${material.slice(1)}`,
    hue,
    accent: `hsl(${hue} ${sat}% ${light}%)`,
    accent2: `hsl(${(hue + 140) % 360} ${sat}% ${light}%)`,
    accent3: `hsl(${(hue + 220) % 360} ${sat - 10}% ${light + 4}%)`,
    ink: `hsl(${hue} 30% 92%)`,
    glow: `hsl(${hue} ${sat}% ${light}% / 0.45)`,
    stroke: material === "neon" ? 2.6 : material === "clay" ? 3.4 : 2.8,
    corner: material === "clay" ? 4 : material === "glass" ? 2 : 0.5,
    pattern: rng.pick(PATTERNS),
    material,
  };
}

export function styleVars(s: SessionStyle): Record<string, string> {
  return {
    "--accent": s.accent,
    "--accent-2": s.accent2,
    "--accent-3": s.accent3,
    "--glow": s.glow,
    "--hue": String(s.hue),
  };
}
