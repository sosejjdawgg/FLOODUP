import { createContext, useContext } from "react";
import { describeCell, SEGMENTS } from "../engine/matrix";
import { spanExpected } from "../engine/memory";
import { DEFAULT_DEV, type DevSettings } from "../engine/storage";
import type { Item } from "../engine/types";

export const DevContext = createContext<DevSettings>(DEFAULT_DEV);
export const useDev = () => useContext(DevContext);

const SEG_NAMES = ["top edge", "right edge", "bottom edge", "left edge", "↖ spoke", "↗ spoke", "↘ spoke", "↙ spoke", "↑ spoke", "→ spoke", "↓ spoke", "← spoke"];

/** Plain-text answer for the "reveal answers" cheat. */
export function answerText(item: Item): string {
  switch (item.kind) {
    case "matrix":
      return item.constructive ? `Build: ${describeCell(item.payload.answer)}` : `Option ${item.payload.answerIndex + 1}: ${describeCell(item.payload.answer)}`;
    case "lines": {
      const segs = SEGMENTS.map((_, i) => i).filter((i) => item.payload.answer & (1 << i)).map((i) => SEG_NAMES[i]);
      return item.constructive ? `Draw: ${segs.join(", ")}` : `Option ${item.payload.answerIndex + 1} (${item.payload.op.toUpperCase()})`;
    }
    case "sequence":
      return `Answer: ${item.payload.answer}`;
    case "weights":
      return item.explain.join(" ");
    case "rotation":
      return `Option ${item.payload.answerIndex + 1}`;
    case "orient":
      return `Reachable in ${item.payload.minMoves} turn(s): use ⚡ Solve in the dev bar`;
    case "span":
      return `Tap tiles: ${spanExpected(item.payload).map((t) => t + 1).join(" → ")}`;
    case "speed":
      return `Answers: ${item.payload.trials.map((t) => (t.present ? "Y" : "N")).join(" ")}`;
  }
}

export function answerIndex(item: Item): number | null {
  return item.kind === "matrix" || item.kind === "lines" || item.kind === "sequence" || item.kind === "rotation" ? (item.constructive && item.kind !== "rotation" ? null : item.payload.answerIndex) : null;
}
