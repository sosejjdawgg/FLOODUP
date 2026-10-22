import { useId } from "react";
import { SEGMENTS, type Cell, type ShapeKind } from "../engine/matrix";
import type { WeightShape } from "../engine/weights";

/** Shape outlines in a 100×100 box centred on (50,50). */
export function shapePath(kind: ShapeKind): string {
  switch (kind) {
    case "circle":
      return "M50 8 A42 42 0 1 1 49.9 8 Z";
    case "square":
      return "M14 14 H86 V86 H14 Z";
    case "triangle":
      return "M50 8 L92 84 H8 Z";
    case "hexagon":
      return "M50 6 L88 28 V72 L50 94 L12 72 V28 Z";
    case "diamond":
      return "M50 4 L80 50 L50 96 L20 50 Z";
    case "star":
      return "M50 5 L61 37 L95 37 L67 57 L78 91 L50 70 L22 91 L33 57 L5 37 L39 37 Z";
    case "arrow":
      return "M50 6 L88 46 H64 V94 H36 V46 H12 Z";
    case "wedge":
      return "M50 50 L92 30 A44 44 0 1 0 92 70 Z";
    case "chevron":
      return "M10 22 L50 6 L90 22 V54 L50 38 L10 54 Z M10 62 L50 46 L90 62 V94 L50 78 L10 94 Z";
    case "flag":
      return "M18 6 H32 V94 H18 Z M32 8 L90 26 L32 50 Z";
  }
}

const LAYOUTS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [[0.28, 0.5], [0.72, 0.5]],
  3: [[0.5, 0.27], [0.27, 0.71], [0.73, 0.71]],
  4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
};
const SIZE_SCALE = [0.56, 0.76, 1];

export function cellElements(count: number) {
  return LAYOUTS[Math.max(1, Math.min(4, count))];
}

export function ShapeGlyph({
  kind, tone, color = "var(--accent)", strokeWidth = 7, patternId,
}: { kind: ShapeKind; tone: number; color?: string; strokeWidth?: number; patternId?: string }) {
  const d = shapePath(kind);
  const fill = tone === 0 ? color : tone === 2 && patternId ? `url(#${patternId})` : "transparent";
  return <path d={d} fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" fillRule="evenodd" />;
}

export function StripePattern({ id, color = "var(--accent)" }: { id: string; color?: string }) {
  return (
    <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="14" height="14" fill="transparent" />
      <rect width="6" height="14" fill={color} />
    </pattern>
  );
}

/** A matrix cell rendered as SVG. `ghost` cells are drawn translucent (previews). */
export function CellView({ cell, size = 100, color, ghost }: { cell: Cell; size?: number; color?: string; ghost?: boolean }) {
  const pid = useId().replace(/:/g, "");
  const positions = cellElements(cell.count);
  const crowd = cell.count === 1 ? 0.78 : cell.count === 2 ? 0.44 : 0.42;
  const s = crowd * SIZE_SCALE[cell.size];
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="cell-svg" style={{ opacity: ghost ? 0.55 : 1 }} aria-label={`${cell.count} ${cell.shape}`}>
      <defs>
        <StripePattern id={`st${pid}`} color={color} />
      </defs>
      {positions.map(([x, y], i) => (
        <g key={i} transform={`translate(${x * 100} ${y * 100}) rotate(${cell.rot * 45}) scale(${s}) translate(-50 -50)`}>
          <ShapeGlyph kind={cell.shape} tone={cell.tone} color={color} strokeWidth={3.6 / s} patternId={`st${pid}`} />
        </g>
      ))}
    </svg>
  );
}

export function LinesCell({
  mask, size = 100, interactive, onToggle, highlight,
}: { mask: number; size?: number; interactive?: boolean; onToggle?: (i: number) => void; highlight?: number }) {
  const pad = 14;
  const L = 100 - pad * 2;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`cell-svg lines ${interactive ? "interactive" : ""}`}>
      {interactive && SEGMENTS.map(([x1, y1, x2, y2], i) => (
        <line key={`g${i}`} x1={pad + x1 * L} y1={pad + y1 * L} x2={pad + x2 * L} y2={pad + y2 * L} className="seg-guide" />
      ))}
      {SEGMENTS.map(([x1, y1, x2, y2], i) =>
        mask & (1 << i) ? (
          <line key={i} x1={pad + x1 * L} y1={pad + y1 * L} x2={pad + x2 * L} y2={pad + y2 * L} className={`seg-on ${highlight === i ? "just" : ""}`} />
        ) : null,
      )}
      {interactive && [[0, 0], [0.5, 0], [1, 0], [0, 0.5], [0.5, 0.5], [1, 0.5], [0, 1], [0.5, 1], [1, 1]].map(([x, y], i) => (
        <circle key={`d${i}`} cx={pad + x * L} cy={pad + y * L} r={2.6} className="seg-dot" />
      ))}
      {interactive && SEGMENTS.map(([x1, y1, x2, y2], i) => (
        <line
          key={`h${i}`}
          x1={pad + x1 * L} y1={pad + y1 * L} x2={pad + x2 * L} y2={pad + y2 * L}
          className="seg-hit"
          onPointerDown={(e) => {
            e.preventDefault();
            onToggle?.(i);
          }}
        />
      ))}
    </svg>
  );
}

export function WeightGlyph({ kind, size = 34 }: { kind: WeightShape; size?: number }) {
  const colors: Record<WeightShape, string> = { orb: "var(--accent)", cube: "var(--accent-2)", pyramid: "var(--accent-3)", gem: "#ffd166" };
  const c = colors[kind];
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className="weight-glyph">
      {kind === "orb" && (
        <>
          <circle cx="20" cy="21" r="15" fill={c} />
          <circle cx="15" cy="15" r="5" fill="white" opacity="0.45" />
        </>
      )}
      {kind === "cube" && (
        <>
          <path d="M20 4 L35 12 V29 L20 37 L5 29 V12 Z" fill={c} />
          <path d="M20 4 L35 12 L20 20 L5 12 Z" fill="white" opacity="0.35" />
          <path d="M20 20 V37 L35 29 V12 Z" fill="black" opacity="0.18" />
        </>
      )}
      {kind === "pyramid" && (
        <>
          <path d="M20 4 L37 34 H3 Z" fill={c} />
          <path d="M20 4 L37 34 H20 Z" fill="black" opacity="0.18" />
        </>
      )}
      {kind === "gem" && (
        <>
          <path d="M10 6 H30 L38 16 L20 37 L2 16 Z" fill={c} />
          <path d="M2 16 H38 L30 6 H10 Z" fill="white" opacity="0.35" />
        </>
      )}
    </svg>
  );
}
