import { useEffect, useRef, useState } from "react";
import { panWeight, type Pan, type WeightShape } from "../../engine/weights";
import { fx } from "../../fx/feedback";
import { WeightGlyph } from "../Glyphs";
import { ActionBar, Prompt } from "../ui";
import type { ItemProps } from "./common";
import { useLockKey } from "./keys";

function PanStack({ pieces, onTap, size = 30 }: { pieces: WeightShape[]; onTap?: (i: number) => void; size?: number }) {
  return (
    <div className="pan-stack">
      {pieces.map((s, i) =>
        onTap ? (
          <button key={i} className="pan-piece drop-in" onClick={() => onTap(i)} aria-label={`Remove ${s}`}>
            <WeightGlyph kind={s} size={size} />
          </button>
        ) : (
          <span key={i} className="pan-piece">
            <WeightGlyph kind={s} size={size} />
          </span>
        ),
      )}
    </div>
  );
}

function Scale({ left, right, angle, onTapRight, big, locked }: { left: WeightShape[]; right: WeightShape[]; angle: number; onTapRight?: (i: number) => void; big?: boolean; locked?: boolean }) {
  const size = big ? 34 : 20;
  return (
    <div className={`scale ${big ? "big" : "small"}`}>
      <div className="beam" style={{ transform: `rotate(${angle}deg)` }}>
        <div className="pan left" style={{ transform: `rotate(${-angle}deg)` }}>
          <PanStack pieces={left} size={size} />
          <div className="pan-dish" />
        </div>
        <div className="pan right" style={{ transform: `rotate(${-angle}deg)` }}>
          <PanStack pieces={right} onTap={onTapRight} size={size} />
          <div className="pan-dish" />
        </div>
      </div>
      <div className="fulcrum">{locked && <span className="lock-pin">🔒</span>}</div>
    </div>
  );
}

/** Damped spring for the beam: it only moves when the user releases the lock. */
function useSpring(target: number, active: boolean) {
  const [angle, setAngle] = useState(0);
  const state = useRef({ a: 0, v: 0 });
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const s = state.current;
      const acc = -60 * (s.a - target) - 5.5 * s.v;
      s.v += acc * dt;
      s.a += s.v * dt;
      setAngle(s.a);
      if (Math.abs(s.v) > 0.01 || Math.abs(s.a - target) > 0.01) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [target, active]);
  return angle;
}

export function WeightsItem({ item, trace, submit }: ItemProps<"weights">) {
  const p = item.payload;
  const [right, setRight] = useState<WeightShape[]>([]);
  const [released, setReleased] = useState(false);
  const L = panWeight(p, p.target);
  const R = panWeight(p, right);
  const target = released ? Math.max(-16, Math.min(16, ((R - L) / Math.max(L, R, 1)) * 22)) : 0;
  const angle = useSpring(target, released);
  const ready = right.length > 0 && !released;

  const add = (s: WeightShape) => {
    if (right.length >= p.maxPieces || released) return;
    setRight([...right, s]);
    trace.log("place", s, { step: true });
    fx.place();
  };
  const removeAt = (i: number) => {
    if (released) return;
    trace.log("remove", right[i], { revision: true, step: true });
    setRight(right.filter((_, j) => j !== i));
    fx.remove();
  };

  const release = () => {
    if (!ready) return;
    setReleased(true);
    trace.log("release", right.join(","));
    fx.clunk();
    const correct = L === R;
    setTimeout(() => {
      submit(correct);
    }, 1300);
  };
  useLockKey(release, ready);

  return (
    <div className="item item-weights">
      <Prompt title="Balance the scale" sub="The small scales are balanced. Load the right pan, then release the lock." />
      <div className="refs">
        {p.references.map((ref: Pan, i) => (
          <div key={i} className="ref-card" style={{ animationDelay: `${i * 120}ms` }}>
            <Scale left={ref.left} right={ref.right} angle={0} />
          </div>
        ))}
      </div>
      <div className={`main-scale ${released ? (L === R ? "balanced" : "tipped") : ""}`}>
        <Scale left={p.target} right={right} angle={angle} onTapRight={removeAt} big locked={!released} />
      </div>
      <div className="tray weights-tray">
        {p.tray.map((s) => (
          <button key={s} className="tray-chip" onClick={() => add(s)} aria-label={`Add ${s}`} disabled={released}>
            <WeightGlyph kind={s} size={40} />
          </button>
        ))}
        <span className="tray-note">{right.length}/{p.maxPieces} · tap a piece in the pan to remove it</span>
      </div>
      <ActionBar ready={ready} onLock={release} label="Release" onSkip={released ? undefined : () => submit(false, { skipped: true })} />
    </div>
  );
}
