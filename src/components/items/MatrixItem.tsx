import { useState } from "react";
import { sameCell } from "../../engine/matrix";
import { fx } from "../../fx/feedback";
import { CellView, LinesCell } from "../Glyphs";
import { ActionBar, Prompt } from "../ui";
import { ConstructCell, builtToCell, type Built } from "./ConstructCell";
import { hoverHandlers, type ItemProps } from "./common";
import { useLockKey } from "./keys";

export function MatrixItem({ item, trace, submit }: ItemProps<"matrix">) {
  const p = item.payload;
  const [choice, setChoice] = useState<number | null>(null);
  const [built, setBuilt] = useState<Built>({ shape: null, count: 0, rot: 0, tone: 0, size: 1 });
  const builtCell = builtToCell(built);
  const ready = item.constructive ? !!builtCell : choice !== null;

  const lock = () => {
    if (!ready) return;
    fx.lock();
    const correct = item.constructive ? sameCell(builtCell!, p.answer) : choice === p.answerIndex;
    trace.log("lock", item.constructive ? JSON.stringify(builtCell) : String(choice));
    submit(correct);
  };
  useLockKey(lock, ready);

  const pick = (i: number) => {
    if (choice === i) return;
    trace.log("select", String(i), { revision: choice !== null, step: true });
    setChoice(i);
    fx.select();
  };

  return (
    <div className="item item-matrix">
      <Prompt title={item.constructive ? "Build the missing piece" : "Complete the pattern"} sub={item.constructive ? "Drag shapes in · twist or use the dial to rotate · pinch or S/M/L to resize" : "Find the rule in the rows, then choose the tile that fits."} />
      <div className={`matrix-wrap ${item.constructive ? "compact" : ""}`}>
        <div className="matrix-grid">
          {p.grid.slice(0, 8).map((cell, i) => (
            <div key={i} className="matrix-cell" style={{ animationDelay: `${i * 40}ms` }}>
              <CellView cell={cell} />
            </div>
          ))}
          <div className={`matrix-cell missing ${ready ? "filled" : ""}`} style={{ animationDelay: "320ms" }}>
            {item.constructive ? builtCell ? <CellView cell={builtCell} /> : <span className="q">?</span> : choice !== null ? <CellView cell={p.options[choice]} /> : <span className="q">?</span>}
          </div>
        </div>
      </div>
      {item.constructive ? (
        <ConstructCell tray={p.tray} built={built} setBuilt={setBuilt} trace={trace} />
      ) : (
        <div className="options options-8">
          {p.options.map((o, i) => (
            <button key={i} className={`option ${choice === i ? "selected" : ""}`} onClick={() => pick(i)} {...hoverHandlers(trace, `opt${i}`)} style={{ animationDelay: `${380 + i * 35}ms` }}>
              <CellView cell={o} size={64} />
            </button>
          ))}
        </div>
      )}
      <ActionBar ready={ready} onLock={lock} onSkip={() => submit(false, { skipped: true })} />
    </div>
  );
}

export function LinesItem({ item, trace, submit }: ItemProps<"lines">) {
  const p = item.payload;
  const [choice, setChoice] = useState<number | null>(null);
  const [mask, setMask] = useState(0);
  const [last, setLast] = useState<number | undefined>();
  const ready = item.constructive ? mask !== 0 : choice !== null;

  const lock = () => {
    if (!ready) return;
    fx.lock();
    const correct = item.constructive ? mask === p.answer : choice === p.answerIndex;
    trace.log("lock", item.constructive ? String(mask) : String(choice));
    submit(correct);
  };
  useLockKey(lock, ready);

  const toggle = (i: number) => {
    const on = !(mask & (1 << i));
    setMask(mask ^ (1 << i));
    setLast(i);
    trace.log(on ? "draw" : "erase", String(i), { step: true, revision: !on });
    if (on) fx.place();
    else fx.remove();
  };

  return (
    <div className="item item-lines">
      <Prompt title={item.constructive ? "Draw the missing panel" : "Complete the pattern"} sub={item.constructive ? "Tap a segment to draw it; tap again to erase." : "Each row follows the same overlay rule."} />
      <div className="matrix-wrap compact">
        <div className="matrix-grid">
          {p.grid.slice(0, 8).map((m, i) => (
            <div key={i} className="matrix-cell" style={{ animationDelay: `${i * 40}ms` }}>
              <LinesCell mask={m} />
            </div>
          ))}
          <div className={`matrix-cell missing ${ready ? "filled" : ""}`}>
            {item.constructive ? mask ? <LinesCell mask={mask} /> : <span className="q">?</span> : choice !== null ? <LinesCell mask={p.options[choice]} /> : <span className="q">?</span>}
          </div>
        </div>
      </div>
      {item.constructive ? (
        <div className="lines-canvas-wrap">
          <div className="lines-canvas">
            <LinesCell mask={mask} interactive onToggle={toggle} size={230} highlight={last} />
          </div>
          <button className="mini-btn" disabled={!mask} onClick={() => { setMask(0); trace.log("clear", undefined, { revision: true }); fx.remove(); }}>
            Clear
          </button>
        </div>
      ) : (
        <div className="options options-8">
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
              style={{ animationDelay: `${380 + i * 35}ms` }}
            >
              <LinesCell mask={o} size={64} />
            </button>
          ))}
        </div>
      )}
      <ActionBar ready={ready} onLock={lock} onSkip={() => submit(false, { skipped: true })} />
    </div>
  );
}
