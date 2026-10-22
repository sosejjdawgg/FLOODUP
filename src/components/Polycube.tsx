import { useMemo } from "react";
import { apply, axisAngle, centered, mul, type Mat3, type Vec3 } from "../engine/spatial";

/** Fixed camera: a gentle three-quarter view so all three axes read clearly. */
export const VIEW: Mat3 = mul(axisAngle([1, 0, 0], -0.42), axisAngle([0, 1, 0], -0.55));

const FACES: { n: Vec3; corners: Vec3[] }[] = [
  { n: [1, 0, 0], corners: [[0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [0.5, -0.5, 0.5]] },
  { n: [-1, 0, 0], corners: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]] },
  { n: [0, 1, 0], corners: [[-0.5, 0.5, -0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5]] },
  { n: [0, -1, 0], corners: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]] },
  { n: [0, 0, 1], corners: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] },
  { n: [0, 0, -1], corners: [[-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5], [0.5, -0.5, -0.5]] },
];

const LIGHT: Vec3 = (() => {
  const v: Vec3 = [-0.45, 0.75, 0.6];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

export function Polycube({
  cubes, rot, size = 200, hue = 200, tilt, className,
}: { cubes: Vec3[]; rot: Mat3; size?: number; hue?: number; tilt?: Mat3; className?: string }) {
  const polys = useMemo(() => {
    const pts = centered(cubes);
    const occupied = new Set(cubes.map((c) => c.join(",")));
    const view = tilt ? mul(tilt, VIEW) : VIEW;
    const m = mul(view, rot);
    const out: { d: string; z: number; shade: number }[] = [];
    pts.forEach((p, idx) => {
      const orig = cubes[idx];
      for (const f of FACES) {
        const neighbour = [orig[0] + f.n[0], orig[1] + f.n[1], orig[2] + f.n[2]].join(",");
        if (occupied.has(neighbour)) continue;
        const n = apply(m, f.n);
        if (n[2] <= 0.001) continue;
        const proj = f.corners.map((c) => apply(m, [p[0] + c[0], p[1] + c[1], p[2] + c[2]]));
        const z = proj.reduce((s, v) => s + v[2], 0) / 4;
        const shade = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
        out.push({ d: proj.map((v, i) => `${i ? "L" : "M"}${v[0].toFixed(3)} ${(-v[1]).toFixed(3)}`).join(" ") + "Z", z, shade });
      }
    });
    return out.sort((a, b) => a.z - b.z);
  }, [cubes, rot, tilt]);

  const extent = Math.max(2.6, Math.sqrt(cubes.length) * 1.55 + 1);
  return (
    <svg viewBox={`${-extent} ${-extent} ${extent * 2} ${extent * 2}`} width={size} height={size} className={`polycube ${className ?? ""}`}>
      {polys.map((p, i) => (
        <path
          key={i}
          d={p.d}
          fill={`hsl(${hue} 70% ${30 + p.shade * 42}%)`}
          stroke={`hsl(${hue} 60% 88% / 0.55)`}
          strokeWidth={0.045}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
