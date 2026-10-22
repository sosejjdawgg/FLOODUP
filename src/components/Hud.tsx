import { useEffect, useRef, useState } from "react";
import type { Estimate } from "../engine/irt";
import { DOMAIN_INFO, DOMAINS, type Domain } from "../engine/types";

function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]} ${pts[0][1]}` : "";
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx} ${y0} ${cx} ${y1} ${x1} ${y1}`;
  }
  return d;
}

/** Ability curve with a confidence band that tightens as evidence arrives. No numbers on purpose. */
export function Trajectory({ points, total, width = 240, height = 64, showAxis }: { points: Estimate[]; total: number; width?: number; height?: number; showAxis?: boolean }) {
  const pad = 6;
  const n = Math.max(total, points.length - 1, 1);
  const x = (i: number) => pad + (i / n) * (width - pad * 2);
  const y = (t: number) => height / 2 - (Math.max(-3, Math.min(3, t)) / 3) * (height / 2 - pad);
  const upper = points.map((p, i) => [x(i), y(p.theta + p.se)] as [number, number]);
  const lower = points.map((p, i) => [x(i), y(p.theta - p.se)] as [number, number]).reverse();
  const band = upper.length > 1 ? `${smoothPath(upper)} L${lower[0][0]} ${lower[0][1]} ${smoothPath(lower).slice(1).replace(/^[^C]*/, "")} Z` : "";
  const line = smoothPath(points.map((p, i) => [x(i), y(p.theta)]));
  const last = points[points.length - 1];
  return (
    <svg className="trajectory" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-label="Live ability trajectory">
      <defs>
        <linearGradient id="traj-band" x1="0" x2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.05" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id="traj-line" x1="0" x2="1">
          <stop offset="0" stopColor="var(--accent-3)" />
          <stop offset="1" stopColor="var(--accent)" />
        </linearGradient>
      </defs>
      <line x1={pad} x2={width - pad} y1={height / 2} y2={height / 2} className="traj-mid" />
      {showAxis && [-2, -1, 1, 2].map((t) => <line key={t} x1={pad} x2={width - pad} y1={y(t)} y2={y(t)} className="traj-grid" />)}
      {band && <path d={band} fill="url(#traj-band)" className="traj-band" />}
      <path d={line} fill="none" stroke="url(#traj-line)" strokeWidth={2.6} strokeLinecap="round" className="traj-line" />
      {last && (
        <g transform={`translate(${x(points.length - 1)} ${y(last.theta)})`} className="traj-head">
          <circle r={7} fill="var(--glow)" className="traj-pulse" />
          <circle r={3.6} fill="var(--accent)" stroke="white" strokeWidth={1.4} />
        </g>
      )}
    </svg>
  );
}

/** Domain orbs that brighten or dim with the current estimate in that domain. */
export function DomainHeat({ values, active }: { values: Record<Domain, Estimate | null>; active?: Domain }) {
  const prev = useRef(values);
  const [bumped, setBumped] = useState<Domain | null>(null);
  useEffect(() => {
    const changed = DOMAINS.find((d) => values[d]?.theta !== prev.current[d]?.theta);
    prev.current = values;
    if (changed) {
      setBumped(changed);
      const t = setTimeout(() => setBumped(null), 700);
      return () => clearTimeout(t);
    }
  }, [values]);
  return (
    <div className="heat">
      {DOMAINS.map((d) => {
        const v = values[d];
        const heat = v ? 1 / (1 + Math.exp(-1.6 * v.theta)) : 0;
        return (
          <div key={d} className={`heat-orb ${v ? "known" : ""} ${active === d ? "active" : ""} ${bumped === d ? "bump" : ""}`} title={DOMAIN_INFO[d].name} style={{ ["--heat" as string]: heat.toFixed(3) }}>
            <span className="heat-core">{DOMAIN_INFO[d].glyph}</span>
            <span className="heat-label">{DOMAIN_INFO[d].short}</span>
          </div>
        );
      })}
    </div>
  );
}

export type Mood = "idle" | "think" | "happy" | "wow" | "sleep";

/** Pip, the guide. A squishy orb with feelings. */
export function Mascot({ mood = "idle", size = 72, say }: { mood?: Mood; size?: number; say?: string }) {
  return (
    <div className={`mascot mood-${mood}`} style={{ width: size, height: size }}>
      {say && <div className="speech">{say}</div>}
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <radialGradient id="pip-body" cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="white" stopOpacity="0.95" />
            <stop offset="0.25" stopColor="var(--accent)" />
            <stop offset="1" stopColor="var(--accent-3)" />
          </radialGradient>
        </defs>
        <ellipse cx="50" cy="94" rx="26" ry="4" className="pip-shadow" />
        <g className="pip-body">
          <path d="M50 10 C78 10 92 32 92 56 C92 78 74 90 50 90 C26 90 8 78 8 56 C8 32 22 10 50 10 Z" fill="url(#pip-body)" />
          <path d="M50 10 C54 2 62 0 66 4" stroke="var(--accent-3)" strokeWidth="4" fill="none" strokeLinecap="round" />
          <circle cx="67" cy="4" r="4" fill="var(--accent-2)" />
          <g className="pip-eyes">
            {mood === "happy" ? (
              <>
                <path d="M30 52 Q36 44 42 52" stroke="#1a1640" strokeWidth="4.5" fill="none" strokeLinecap="round" />
                <path d="M58 52 Q64 44 70 52" stroke="#1a1640" strokeWidth="4.5" fill="none" strokeLinecap="round" />
              </>
            ) : mood === "sleep" ? (
              <>
                <path d="M30 52 H42" stroke="#1a1640" strokeWidth="4" strokeLinecap="round" />
                <path d="M58 52 H70" stroke="#1a1640" strokeWidth="4" strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx="36" cy="50" rx="6" ry={mood === "wow" ? 9 : 8} fill="#1a1640" />
                <ellipse cx="64" cy="50" rx="6" ry={mood === "wow" ? 9 : 8} fill="#1a1640" />
                <circle cx="38" cy="46" r="2.2" fill="white" />
                <circle cx="66" cy="46" r="2.2" fill="white" />
              </>
            )}
          </g>
          <ellipse cx="26" cy="64" rx="6" ry="3.5" fill="#ff7aa8" opacity="0.55" />
          <ellipse cx="74" cy="64" rx="6" ry="3.5" fill="#ff7aa8" opacity="0.55" />
          {mood === "wow" ? <ellipse cx="50" cy="70" rx="5" ry="6" fill="#1a1640" /> : mood === "think" ? <path d="M44 70 H56" stroke="#1a1640" strokeWidth="3.5" strokeLinecap="round" /> : <path d="M42 66 Q50 74 58 66" stroke="#1a1640" strokeWidth="3.5" fill="none" strokeLinecap="round" />}
        </g>
      </svg>
    </div>
  );
}

/** Lightweight confetti burst on a canvas overlay. */
export function Confetti({ fire }: { fire: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!fire || !ref.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current;
    const ctx = canvas.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const styles = getComputedStyle(document.documentElement);
    const colors = [styles.getPropertyValue("--accent"), styles.getPropertyValue("--accent-2"), styles.getPropertyValue("--accent-3"), "#ffd166", "#ffffff"].map((c) => c.trim() || "#fff");
    const parts = Array.from({ length: 140 }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 120,
      y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 15 - 5,
      r: Math.random() * 6 + 3,
      a: Math.random() * Math.PI,
      va: (Math.random() - 0.5) * 0.4,
      c: colors[Math.floor(Math.random() * colors.length)],
      shape: Math.floor(Math.random() * 3),
    }));
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of parts) {
        p.vy += 0.42;
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.a += p.va;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.fillStyle = p.c;
        if (p.shape === 0) ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
        else if (p.shape === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, p.r / 1.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(0, -p.r);
          ctx.lineTo(p.r, p.r);
          ctx.lineTo(-p.r, p.r);
          ctx.fill();
        }
        ctx.restore();
      }
      if (now - t0 < 3500) raf = requestAnimationFrame(loop);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [fire]);
  return <canvas ref={ref} className="confetti" />;
}
