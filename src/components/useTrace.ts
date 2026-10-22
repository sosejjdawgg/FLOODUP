import { useCallback, useRef } from "react";
import type { RawResponse } from "../engine/session";
import type { Observation, TraceEvent } from "../engine/types";

/**
 * Process logger for one item: timestamped actions, first-action latency,
 * revisions (changing something already decided) and construction steps.
 */
export function useTrace() {
  const start = useRef(performance.now());
  const events = useRef<TraceEvent[]>([]);
  const first = useRef<number | null>(null);
  const revisions = useRef(0);
  const steps = useRef(0);

  const log = useCallback((type: string, detail?: string, opts: { revision?: boolean; step?: boolean; passive?: boolean } = {}) => {
    const t = Math.round(performance.now() - start.current);
    events.current.push({ t, type, detail });
    if (!opts.passive && first.current === null) first.current = t;
    if (opts.revision) revisions.current++;
    if (opts.step) steps.current++;
  }, []);

  const restart = useCallback(() => {
    start.current = performance.now();
  }, []);

  const finish = useCallback((correct: boolean, extra: { skipped?: boolean; observations?: Observation[] } = {}): RawResponse => {
    const rtMs = Math.round(performance.now() - start.current);
    return {
      correct,
      skipped: extra.skipped,
      observations: extra.observations,
      events: events.current.slice(),
      rtMs,
      firstActionMs: first.current ?? rtMs,
      revisions: revisions.current,
      steps: steps.current,
    };
  }, []);

  return { log, finish, restart };
}

export type Trace = ReturnType<typeof useTrace>;
