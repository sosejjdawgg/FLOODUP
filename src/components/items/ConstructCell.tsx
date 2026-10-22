import { useEffect, useRef, useState } from "react";
import { ROT_PERIOD, type Cell, type ShapeKind } from "../../engine/matrix";
import { fx } from "../../fx/feedback";
import { CellView, ShapeGlyph, StripePattern, cellElements } from "../Glyphs";
import type { Trace } from "../useTrace";

export interface Built {
  shape: ShapeKind | null;
  count: number;
  rot: number;
  tone: number;
  size: number;
}

export function builtToCell(b: Built): Cell | null {
  return b.shape && b.count > 0 ? { shape: b.shape, count: b.count, rot: ((b.rot % 8) + 8) % 8, tone: b.tone, size: b.size } : null;
}

const SIZE_SCALE = [0.56, 0.76, 1];
const TONE_LABEL = ["Solid", "Outline", "Striped"];

/**
 * The construction canvas. Drag (or tap) primitives in, twist or turn the dial to rotate,
 * pinch or tap S/M/L to scale, pick a fill, and fling pieces out to remove them.
 */
export function ConstructCell({ tray, built, setBuilt, trace }: { tray: ShapeKind[]; built: Built; setBuilt: (b: Built) => void; trace: Trace }) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ shape: ShapeKind; x: number; y: number; over: boolean } | null>(null);
  const [liveAngle, setLiveAngle] = useState<number | null>(null); // degrees while twisting
  const [pop, setPop] = useState(0);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ angle0: number; dist0: number; rot0: number; size0: number; lastTick: number } | null>(null);
  const builtRef = useRef(built);
  builtRef.current = built;

  const update = (patch: Partial<Built>, kind: string, detail: string, revision: boolean) => {
    const next = { ...builtRef.current, ...patch };
    builtRef.current = next;
    setBuilt(next);
    trace.log(kind, detail, { step: true, revision });
  };

  const addShape = (shape: ShapeKind) => {
    const b = builtRef.current;
    if (b.shape && b.shape !== shape && b.count > 0) {
      update({ shape }, "morph", `${b.shape}->${shape}`, true);
      fx.select();
    } else if (b.count >= 4) {
      fx.miss();
      return;
    } else {
      update({ shape, count: b.count + 1 }, "add", shape, false);
      fx.place();
    }
    setPop((p) => p + 1);
  };

  const removeOne = () => {
    const b = builtRef.current;
    if (b.count <= 0) return;
    update({ count: b.count - 1, shape: b.count - 1 === 0 ? null : b.shape }, "remove", String(b.count - 1), true);
    fx.remove();
  };

  // ── Tray drag ──
  const startTrayDrag = (shape: ShapeKind, e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX, startY = e.clientY;
    let moved = false;
    const over = (x: number, y: number) => {
      const r = canvasRef.current?.getBoundingClientRect();
      return !!r && x > r.left && x < r.right && y > r.top && y < r.bottom;
    };
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 6) moved = true;
      if (moved) setDrag({ shape, x: ev.clientX, y: ev.clientY, over: over(ev.clientX, ev.clientY) });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      setDrag(null);
      if (!moved || over(ev.clientX, ev.clientY)) addShape(shape);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  // ── Canvas gestures: two-finger twist/pinch, one-finger fling-out to remove ──
  const center = () => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, r };
  };

  const onCanvasDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = {
        angle0: Math.atan2(b.y - a.y, b.x - a.x),
        dist0: Math.hypot(b.x - a.x, b.y - a.y),
        rot0: builtRef.current.rot,
        size0: builtRef.current.size,
        lastTick: builtRef.current.rot,
      };
    }
  };

  const onCanvasMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (pointers.current.size === 2 && g) {
      const [a, b] = [...pointers.current.values()];
      const ang = Math.atan2(b.y - a.y, b.x - a.x) - g.angle0;
      const deg = g.rot0 * 45 + (ang * 180) / Math.PI;
      setLiveAngle(deg);
      const snapped = Math.round(deg / 45);
      if (snapped !== g.lastTick) {
        g.lastTick = snapped;
        fx.tick();
      }
      const ratio = Math.hypot(b.x - a.x, b.y - a.y) / g.dist0;
      const size = Math.max(0, Math.min(2, g.size0 + Math.round(Math.log(ratio) / Math.log(1.35))));
      if (size !== builtRef.current.size) {
        update({ size }, "scale", String(size), true);
        fx.tick();
      }
    }
  };

  const onCanvasUp = (e: React.PointerEvent) => {
    const p = pointers.current.get(e.pointerId);
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (g && pointers.current.size < 2) {
      gesture.current = null;
      if (liveAngle !== null) {
        const rot = ((Math.round(liveAngle / 45) % 8) + 8) % 8;
        setLiveAngle(null);
        if (rot !== builtRef.current.rot) update({ rot }, "rotate", String(rot), true);
      }
      return;
    }
    // Single-pointer fling outside the canvas removes a piece.
    if (p && canvasRef.current) {
      const { r } = center();
      if (e.clientX < r.left - 10 || e.clientX > r.right + 10 || e.clientY < r.top - 10 || e.clientY > r.bottom + 10) removeOne();
    }
  };

  // ── Rotation dial ──
  const dialDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const { cx, cy } = center();
    let last = builtRef.current.rot;
    let current = builtRef.current.rot * 45;
    const move = (ev: PointerEvent) => {
      const deg = (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + 90;
      current = deg;
      setLiveAngle(deg);
      const s = Math.round(deg / 45);
      if (s !== last) {
        last = s;
        fx.tick();
      }
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const rot = ((Math.round(current / 45) % 8) + 8) % 8;
      setLiveAngle(null);
      if (rot !== builtRef.current.rot) update({ rot }, "rotate", String(rot), true);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const step = (d: number) => {
    update({ rot: (((builtRef.current.rot + d) % 8) + 8) % 8 }, "rotate", String(builtRef.current.rot + d), true);
    fx.tick();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "q" || e.key === "Q") step(-1);
      if (e.key === "e" || e.key === "E") step(1);
      if (e.key === "Backspace") removeOne();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const angle = liveAngle ?? built.rot * 45;
  const positions = cellElements(built.count || 1);
  const crowd = built.count <= 1 ? 0.78 : built.count === 2 ? 0.44 : 0.42;
  const s = crowd * SIZE_SCALE[built.size];
  const rotatable = built.shape ? ROT_PERIOD[built.shape] > 1 : true;

  return (
    <div className="construct">
      <div className="construct-stage">
        <div
          ref={canvasRef}
          className={`construct-canvas ${drag?.over ? "drop-hot" : ""} ${built.count === 0 ? "empty" : ""}`}
          onPointerDown={onCanvasDown}
          onPointerMove={onCanvasMove}
          onPointerUp={onCanvasUp}
          onPointerCancel={onCanvasUp}
        >
          <svg viewBox="0 0 100 100" className="construct-svg">
            <defs>
              <StripePattern id="construct-stripe" />
            </defs>
            {built.shape && built.count > 0 &&
              positions.map(([x, y], i) => (
                <g key={`${i}-${pop}`} className={i === built.count - 1 ? "pop-in-svg" : ""} style={{ transformOrigin: `${x * 100}px ${y * 100}px` }}>
                  <g transform={`translate(${x * 100} ${y * 100}) rotate(${angle}) scale(${s}) translate(-50 -50)`} style={{ transition: liveAngle === null ? "transform 0.35s cubic-bezier(.34,1.56,.64,1)" : "none" }}>
                    <ShapeGlyph kind={built.shape!} tone={built.tone} strokeWidth={3.6 / s} patternId="construct-stripe" />
                  </g>
                </g>
              ))}
            {built.count === 0 && (
              <text x="50" y="53" textAnchor="middle" className="construct-empty">
                drop shapes here
              </text>
            )}
          </svg>
          <div className="dial" style={{ transform: `rotate(${angle}deg)` }}>
            <button className={`dial-knob ${rotatable ? "" : "disabled"}`} aria-label="Rotate" onPointerDown={dialDrag} />
          </div>
        </div>
        <div className="construct-side">
          <div className="seg">
            <button onClick={() => step(-1)} aria-label="Rotate left">⟲</button>
            <button onClick={() => step(1)} aria-label="Rotate right">⟳</button>
          </div>
          <div className="seg">
            {[0, 1, 2].map((sz) => (
              <button
                key={sz}
                className={built.size === sz ? "on" : ""}
                onClick={() => {
                  if (sz !== built.size) update({ size: sz }, "scale", String(sz), true);
                  fx.tick();
                }}
              >
                {"SML"[sz]}
              </button>
            ))}
          </div>
          <div className="seg tones">
            {[0, 1, 2].map((t) => (
              <button
                key={t}
                aria-label={TONE_LABEL[t]}
                className={built.tone === t ? "on" : ""}
                onClick={() => {
                  if (t !== built.tone) update({ tone: t }, "fill", String(t), true);
                  fx.tick();
                }}
              >
                <svg viewBox="0 0 100 100" width="22" height="22">
                  <defs>
                    <StripePattern id={`tone-swatch-${t}`} />
                  </defs>
                  <ShapeGlyph kind="circle" tone={t} strokeWidth={12} patternId={`tone-swatch-${t}`} />
                </svg>
              </button>
            ))}
          </div>
          <div className="seg">
            <button onClick={removeOne} disabled={built.count === 0} aria-label="Remove one">
              −1
            </button>
          </div>
        </div>
      </div>
      <div className="tray">
        {tray.map((shape) => (
          <button key={shape} className="tray-chip" onPointerDown={(e) => startTrayDrag(shape, e)} aria-label={`Add ${shape}`}>
            <CellView cell={{ shape, count: 1, rot: 0, tone: 0, size: 1 }} size={44} />
          </button>
        ))}
      </div>
      {drag && (
        <div className="drag-ghost" style={{ left: drag.x, top: drag.y }}>
          <CellView cell={{ shape: drag.shape, count: 1, rot: 0, tone: built.tone, size: 2 }} size={64} />
        </div>
      )}
    </div>
  );
}
