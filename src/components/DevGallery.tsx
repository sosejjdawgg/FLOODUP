// Development harness: render any item kind/level directly, or a simulated results page.
// Reached with ?gallery=matrix&level=5&build=1 or ?demo=results while running `npm run dev`.

import { useMemo, useState } from "react";
import { buildItem } from "../engine/bank";
import { makeRng } from "../engine/rng";
import { createSession, isFinished, nextItem, record } from "../engine/session";
import type { ItemKind } from "../engine/types";
import { ItemPlayer } from "./ItemPlayer";
import { Results } from "./Results";

export function DevGallery({ params }: { params: URLSearchParams }) {
  const [n, setN] = useState(0);
  const kind = (params.get("gallery") ?? "matrix") as ItemKind;
  const level = Number(params.get("level") ?? 5);
  const build = params.get("build") === "1";
  const seed = Number(params.get("seed") ?? 7) + n;
  const item = useMemo(() => buildItem(kind, level, build, seed), [kind, level, build, seed]);
  return (
    <div className="runner">
      <div className="item-card" key={item.id}>
        <ItemPlayer item={item} hue={230} onDone={(r) => { console.log("result", r); setN(n + 1); }} />
      </div>
    </div>
  );
}

export function DemoResults() {
  const session = useMemo(() => {
    let s = createSession("standard", 99);
    const rng = makeRng(3);
    while (!isFinished(s)) {
      const item = nextItem(s)!;
      const p = 1 / (1 + Math.exp(-1.7 * item.a * (0.9 - item.b)));
      s = record(s, item, { correct: rng.next() < p, events: [{ t: 1200, type: "select" }, { t: 5200, type: "select" }, { t: 9000, type: "lock" }], rtMs: 8000 + rng.next() * 30000, firstActionMs: 2500, revisions: rng.int(0, 3), steps: 3 });
    }
    return s;
  }, []);
  return <Results session={session} apiKey="" onHome={() => {}} onRetake={() => {}} onPractice={() => {}} onOpenSettings={() => {}} />;
}
