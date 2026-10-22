// "X-ray" explanations: visuals that make the hidden rule of an item visible.

import { SEGMENTS, ROT_PERIOD, type Attr, type Cell } from "../../engine/matrix";
import { canonical, mirror } from "../../engine/spatial";
import { spanExpected } from "../../engine/memory";
import type { Item } from "../../engine/types";
import { WEIGHT_SHAPES } from "../../engine/weights";
import { CellView, WeightGlyph } from "../Glyphs";
import { Polycube } from "../Polycube";

/** A line panel where every segment is coloured by where it came from. */
export function XLines({ a, b, mask, size = 78 }: { a: number; b: number; mask: number; size?: number }) {
  const pad = 14, L = 72;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="cell-svg xlines">
      {SEGMENTS.map(([x1, y1, x2, y2], i) => {
        if (!(mask & (1 << i))) return null;
        const inA = !!(a & (1 << i)), inB = !!(b & (1 << i));
        const cls = inA && inB ? "both" : inA ? "only-a" : inB ? "only-b" : "neither";
        return <line key={i} x1={pad + x1 * L} y1={pad + y1 * L} x2={pad + x2 * L} y2={pad + y2 * L} className={`xl ${cls}`} />;
      })}
    </svg>
  );
}

const OP_SYMBOL: Record<string, string> = { or: "OR", xor: "XOR", and: "AND", diff: "MINUS" };
const OP_NAME: Record<string, string> = {
  or: "Combine: keep every line",
  xor: "Exclusive: shared lines cancel",
  and: "Common: keep only shared lines",
  diff: "Subtract: panel 1 minus panel 2",
};

function LinesXRay({ item }: { item: Extract<Item, { kind: "lines" }> }) {
  const g = item.payload.grid;
  return (
    <div className="xray">
      <div className="xray-legend">
        <span><i className="only-a" />only in panel 1</span>
        <span><i className="only-b" />only in panel 2</span>
        <span><i className="both" />in both</span>
      </div>
      {[0, 1, 2].map((r) => {
        const a = g[r * 3], b = g[r * 3 + 1], c = g[r * 3 + 2];
        return (
          <div className={`xray-row ${r === 2 ? "answer-row" : ""}`} key={r} style={{ animationDelay: `${r * 160}ms` }}>
            <span className="xray-label">{r === 2 ? "Row 3" : `Row ${r + 1}`}</span>
            <XLines a={a} b={b} mask={a} />
            <span className="xray-op">+</span>
            <XLines a={a} b={b} mask={b} />
            <span className="xray-op chip">{OP_SYMBOL[item.payload.op]}</span>
            <XLines a={a} b={b} mask={c} />
          </div>
        );
      })}
      <p className="xray-rule"><b>{OP_NAME[item.payload.op]}.</b> {item.explain[0]}</p>
    </div>
  );
}

const ATTR_LABEL: Record<Attr, string> = { shape: "Shape", count: "Count", rot: "Angle", tone: "Fill", size: "Size" };

function AttrValue({ cell, attr }: { cell: Cell; attr: Attr }) {
  switch (attr) {
    case "shape":
      return <CellView cell={{ shape: cell.shape, count: 1, rot: 0, tone: 0, size: 1 }} size={22} />;
    case "count":
      return <b>{cell.count}</b>;
    case "rot":
      return ROT_PERIOD[cell.shape] > 1 ? <span className="rot-arrow" style={{ transform: `rotate(${cell.rot * 45}deg)` }}>↑</span> : <b>–</b>;
    case "tone":
      return <span className={`tone-dot t${cell.tone}`} />;
    case "size":
      return <b>{"SML"[cell.size]}</b>;
  }
}

function MatrixXRay({ item }: { item: Extract<Item, { kind: "matrix" }> }) {
  const { grid, varied } = item.payload;
  return (
    <div className="xray">
      <div className="matrix-grid small">
        {grid.map((cell, i) => (
          <div key={i} className={`matrix-cell ${i === 8 ? "answer" : ""}`}>
            <CellView cell={cell} />
          </div>
        ))}
      </div>
      <div className="tracks">
        {varied.map((attr) => (
          <div className="track" key={attr}>
            <span className="track-name">{ATTR_LABEL[attr]}</span>
            {[0, 1, 2].map((r) => (
              <span className={`track-row ${r === 2 ? "last" : ""}`} key={r}>
                {[0, 1, 2].map((c) => (
                  <span className={`track-val ${r === 2 && c === 2 ? "answer" : ""}`} key={c}>
                    <AttrValue cell={grid[r * 3 + c]} attr={attr} />
                  </span>
                ))}
              </span>
            ))}
          </div>
        ))}
      </div>
      <ul className="xray-list">{item.explain.map((e, i) => <li key={i}>{e}</li>)}</ul>
    </div>
  );
}

function SequenceXRay({ item }: { item: Extract<Item, { kind: "sequence" }> }) {
  const all = [...item.payload.terms, item.payload.answer];
  const gaps = all.slice(1).map((x, i) => x - all[i]);
  const constant = gaps.every((g) => g === gaps[0]);
  const gaps2 = gaps.slice(1).map((x, i) => x - gaps[i]);
  const interleaved = item.tags.includes("series:interleaved");
  const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  return (
    <div className="xray">
      <div className="gap-view">
        <div className="gap-row">
          {all.map((t, i) => <span key={i} className={`gap-num ${i === all.length - 1 ? "answer" : ""} ${interleaved ? (i % 2 ? "alt" : "") : ""}`}>{t}</span>)}
        </div>
        {!interleaved && (
          <div className="gap-row offset">
            {gaps.map((g, i) => <span key={i} className="gap-diff" style={{ animationDelay: `${i * 90}ms` }}>{fmt(g)}</span>)}
          </div>
        )}
        {!interleaved && !constant && item.tags.includes("series:second-order") && (
          <div className="gap-row offset2">
            {gaps2.map((g, i) => <span key={i} className="gap-diff second" style={{ animationDelay: `${400 + i * 90}ms` }}>{fmt(g)}</span>)}
          </div>
        )}
      </div>
      <ul className="xray-list">{item.explain.map((e, i) => <li key={i}>{e}</li>)}</ul>
    </div>
  );
}

function WeightsXRay({ item }: { item: Extract<Item, { kind: "weights" }> }) {
  const p = item.payload;
  return (
    <div className="xray">
      <div className="weight-values">
        {WEIGHT_SHAPES.filter((s) => p.shapes.includes(s)).map((s) => (
          <span key={s} className="weight-value"><WeightGlyph kind={s} size={30} /> = <b>{p.weights[s]}</b></span>
        ))}
      </div>
      <ul className="xray-list">{item.explain.map((e, i) => <li key={i}>{e}</li>)}</ul>
    </div>
  );
}

function RotationXRay({ item, hue }: { item: Extract<Item, { kind: "rotation" }>; hue: number }) {
  const p = item.payload;
  const target = canonical(p.target);
  const mir = canonical(mirror(p.target));
  return (
    <div className="xray">
      <div className="options options-4 cubes static">
        {p.options.map((o, i) => {
          const c = canonical(o.cubes);
          const label = c === target ? "✓ Same object" : c === mir ? "Mirror image" : "Cube moved";
          return (
            <div key={i} className={`option ${c === target ? "correct" : "impostor"}`}>
              <Polycube cubes={o.cubes} rot={o.rot} size={90} hue={hue} />
              <span className="opt-label">{label}</span>
            </div>
          );
        })}
      </div>
      <ul className="xray-list">{item.explain.map((e, i) => <li key={i}>{e}</li>)}</ul>
    </div>
  );
}

export function XRay({ item, hue = 230 }: { item: Item; hue?: number }) {
  switch (item.kind) {
    case "lines":
      return <LinesXRay item={item} />;
    case "matrix":
      return <MatrixXRay item={item} />;
    case "sequence":
      return <SequenceXRay item={item} />;
    case "weights":
      return <WeightsXRay item={item} />;
    case "rotation":
      return <RotationXRay item={item} hue={hue} />;
    case "orient":
      return (
        <div className="xray center">
          <Polycube cubes={item.payload.cubes} rot={item.payload.targetRot} size={130} hue={hue} />
          <ul className="xray-list">{item.explain.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      );
    case "span": {
      const exp = spanExpected(item.payload);
      return (
        <div className="xray center">
          <div className="span-grid small" style={{ gridTemplateColumns: `repeat(${item.payload.size}, 1fr)` }}>
            {Array.from({ length: item.payload.size ** 2 }, (_, i) => (
              <div key={i} className={`span-tile ${exp.includes(i) ? "tapped" : ""}`}>
                {exp.includes(i) && <span className="tap-order">{exp.indexOf(i) + 1}</span>}
              </div>
            ))}
          </div>
          <ul className="xray-list"><li>The numbers show the order you needed to tap{item.payload.backward ? " (already reversed for you)" : ""}.</li></ul>
        </div>
      );
    }
    case "speed":
      return <ul className="xray-list">{item.explain.map((e, i) => <li key={i}>{e}</li>)}</ul>;
  }
}
