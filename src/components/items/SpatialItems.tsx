import { useEffect, useRef, useState } from "react";
import { MOVES, axisAngle, mul, nearestRotation, orientationMatches, transpose, type Mat3, type Vec3 } from "../../engine/spatial";
import { fx } from "../../fx/feedback";
import { Polycube } from "../Polycube";
import { ActionBar, Prompt } from "../ui";
import { hoverHandlers, type ItemProps } from "./common";
import { useLockKey } from "./keys";

export function RotationItem({ item, trace, submit, hue }: ItemProps<"rotation">) {
  const p = item.payload;
  const [choice, setChoice] = useState<number | null>(null);
  const ready = choice !== null;
  const lock = () => {
    if (!ready) return;
    fx.lock();
    trace.log("lock", String(choice));
    submit(choice === p.answerIndex);
  };
  useLockKey(lock, ready);
  return (
    <div className="item item-rotation">
      <Prompt title="Which one is the same object?" sub="Three are impostors: mirror images or one cube moved." />
      <div className="spotlight">
        <Polycube cubes={p.target} rot={p.targetRot} size={190} hue={hue} />
      </div>
      <div className="options options-4 cubes">
        {p.options.map((o, i) => (
          <button
            key={i}
            className={`option ${choice === i ? "selected" : ""}`}
            onClick={() => {
              if (choice === i) return;
              trace.log("select", String(i), { revision: choice !== null, step: true });
              setChoice(i);
              fx.select();
            }}
            {...hoverHandlers(trace, `opt${i}`)}
            style={{ animationDelay: `${200 + i * 70}ms` }}
          >
            <Polycube cubes={o.cubes} rot={o.rot} size={120} hue={(hue + 30) % 360} />
          </button>
        ))}
      </div>
      <ActionBar ready={ready} onLock={lock} onSkip={() => submit(false, { skipped: true })} />
    </div>
  );
}

/** Axis + angle of a rotation matrix, used to animate between orientations. */
function toAxisAngle(m: Mat3): { axis: Vec3; angle: number } {
  const cos = Math.max(-1, Math.min(1, (m[0] + m[4] + m[8] - 1) / 2));
  const angle = Math.acos(cos);
  if (angle < 1e-6) return { axis: [1, 0, 0], angle: 0 };
  if (Math.PI - angle < 1e-4) {
    const xx = Math.sqrt(Math.max(0, (m[0] + 1) / 2));
    const yy = Math.sqrt(Math.max(0, (m[4] + 1) / 2));
    const zz = Math.sqrt(Math.max(0, (m[8] + 1) / 2));
    let axis: Vec3 = xx >= yy && xx >= zz ? [xx, m[1] / (2 * xx), m[2] / (2 * xx)] : yy >= zz ? [m[1] / (2 * yy), yy, m[5] / (2 * yy)] : [m[2] / (2 * zz), m[5] / (2 * zz), zz];
    const l = Math.hypot(...axis);
    axis = [axis[0] / l, axis[1] / l, axis[2] / l];
    return { axis, angle };
  }
  const s = 2 * Math.sin(angle);
  return { axis: [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s], angle };
}

function useAnimatedRotation(initial: Mat3) {
  const [display, setDisplay] = useState<Mat3>(initial);
  const displayRef = useRef(initial);
  const raf = useRef(0);
  const animateTo = (target: Mat3, ms = 320) => {
    cancelAnimationFrame(raf.current);
    const from = displayRef.current;
    const { axis, angle } = toAxisAngle(mul(target, transpose(from)));
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - t, 3) * (1 - 1.6 * t * (1 - t)); // ease-out with a hint of overshoot
      const m = t >= 1 ? target : mul(axisAngle(axis, angle * e), from);
      displayRef.current = m;
      setDisplay(m);
      if (t < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  const setNow = (m: Mat3) => {
    cancelAnimationFrame(raf.current);
    displayRef.current = m;
    setDisplay(m);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return { display, animateTo, setNow };
}

/** Optional device-tilt parallax: a small view wobble for depth, never changes the answer state. */
function useTilt(enabled: boolean): Mat3 | undefined {
  const [tilt, setTilt] = useState<Mat3 | undefined>();
  useEffect(() => {
    if (!enabled) {
      setTilt(undefined);
      return;
    }
    const on = (e: DeviceOrientationEvent) => {
      const bx = Math.max(-20, Math.min(20, (e.beta ?? 45) - 45)) * (Math.PI / 180);
      const gy = Math.max(-20, Math.min(20, e.gamma ?? 0)) * (Math.PI / 180);
      setTilt(mul(axisAngle([1, 0, 0], bx * 0.6), axisAngle([0, 1, 0], gy * 0.6)));
    };
    window.addEventListener("deviceorientation", on);
    return () => window.removeEventListener("deviceorientation", on);
  }, [enabled]);
  return tilt;
}

export function OrientItem({ item, trace, submit, hue }: ItemProps<"orient">) {
  const p = item.payload;
  const [rot, setRot] = useState<Mat3>(p.startRot);
  const rotRef = useRef(p.startRot);
  const { display, animateTo, setNow } = useAnimatedRotation(p.startRot);
  const [moves, setMoves] = useState(0);
  const [tiltOn, setTiltOn] = useState(false);
  const tilt = useTilt(tiltOn);
  type Drag = { x: number; y: number; axis: Vec3 | null; angle: number; pointers: Map<number, { x: number; y: number }>; twist0?: number };
  const drag = useRef<Drag | null>(null);

  const commit = (next: Mat3, label: string) => {
    const snapped = nearestRotation(next);
    const changed = snapped.some((v, i) => v !== rotRef.current[i]);
    rotRef.current = snapped;
    setRot(snapped);
    animateTo(snapped);
    if (changed) {
      setMoves((m) => m + 1);
      trace.log("turn", label, { step: true });
      fx.whoosh();
    }
  };

  const move = (name: keyof typeof MOVES) => commit(mul(MOVES[name], rotRef.current), name);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, keyof typeof MOVES> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", q: "ccw", e: "cw" };
      const m = map[e.key];
      if (m) {
        e.preventDefault();
        move(m);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const d: Drag = drag.current ?? { x: e.clientX, y: e.clientY, axis: null, angle: 0, pointers: new Map() };
    d.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (d.pointers.size === 2) {
      const [a, b] = [...d.pointers.values()];
      d.twist0 = Math.atan2(b.y - a.y, b.x - a.x);
      d.axis = [0, 0, 1];
    }
    drag.current = d;
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !d.pointers.has(e.pointerId)) return;
    d.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (d.pointers.size === 2 && d.twist0 !== undefined) {
      const [a, b] = [...d.pointers.values()];
      d.angle = -(Math.atan2(b.y - a.y, b.x - a.x) - d.twist0);
    } else {
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.axis && Math.hypot(dx, dy) > 8) d.axis = Math.abs(dx) > Math.abs(dy) ? [0, 1, 0] : [1, 0, 0];
      if (!d.axis) return;
      d.angle = (d.axis[1] ? dx : dy) * 0.012;
    }
    setNow(mul(axisAngle(d.axis!, d.angle), rotRef.current));
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    d.pointers.delete(e.pointerId);
    if (d.pointers.size > 0) return;
    drag.current = null;
    if (d.axis) {
      const quarter = Math.round(d.angle / (Math.PI / 2)) * (Math.PI / 2);
      commit(mul(axisAngle(d.axis, quarter), rotRef.current), `drag:${d.axis.join("")}:${Math.round(quarter / (Math.PI / 2))}`);
    }
  };

  const matched = orientationMatches(p.cubes, rot, p.targetRot);
  const lock = () => {
    fx.lock();
    trace.log("lock", `moves:${moves}`);
    submit(matched);
  };
  useLockKey(lock, moves > 0);

  const enableTilt = async () => {
    const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof DOE.requestPermission === "function") {
      try {
        if ((await DOE.requestPermission()) !== "granted") return;
      } catch {
        return;
      }
    }
    setTiltOn((t) => !t);
  };

  return (
    <div className="item item-orient">
      <Prompt title="Turn it to match" sub="Swipe to turn a quarter-turn · twist with two fingers · or use the arrows." />
      <div className="orient-layout">
        <div className="target-card">
          <span className="chip">Target</span>
          <Polycube cubes={p.cubes} rot={p.targetRot} size={120} hue={(hue + 30) % 360} />
        </div>
        <div className="orient-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <Polycube cubes={p.cubes} rot={display} size={230} hue={hue} tilt={tilt} />
        </div>
      </div>
      <div className="orient-controls">
        <button onClick={() => move("left")} aria-label="Turn left">←</button>
        <button onClick={() => move("up")} aria-label="Tip up">↑</button>
        <button onClick={() => move("down")} aria-label="Tip down">↓</button>
        <button onClick={() => move("right")} aria-label="Turn right">→</button>
        <button onClick={() => move("ccw")} aria-label="Twist left">⟲</button>
        <button onClick={() => move("cw")} aria-label="Twist right">⟳</button>
        {"DeviceOrientationEvent" in window && (
          <button className={tiltOn ? "on" : ""} onClick={enableTilt} aria-label="Tilt to peek">
            📱
          </button>
        )}
      </div>
      <ActionBar ready={moves > 0} onLock={lock} hint={`${moves} turn${moves === 1 ? "" : "s"}`} onSkip={() => submit(false, { skipped: true })} />
    </div>
  );
}
