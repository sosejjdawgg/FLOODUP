import type { Item, Observation } from "../../engine/types";
import type { Trace } from "../useTrace";

export interface ItemProps<K extends Item["kind"]> {
  item: Extract<Item, { kind: K }>;
  trace: Trace;
  submit: (correct: boolean, extra?: { skipped?: boolean; observations?: Observation[] }) => void;
  hue: number;
  practice?: boolean;
}

/** Logs hover dwell (mouse only) on options: a hint of which alternatives were considered. */
export function hoverHandlers(trace: Trace, id: string) {
  let t0 = 0;
  return {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") t0 = performance.now();
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType !== "mouse" || !t0) return;
      const dwell = performance.now() - t0;
      t0 = 0;
      if (dwell > 350) trace.log("dwell", `${id}:${Math.round(dwell)}`, { passive: true });
    },
  };
}
