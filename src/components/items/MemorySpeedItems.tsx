import { useEffect, useRef, useState } from "react";
import { SPEED_A, speedTrialB } from "../../engine/bank";
import { spanExpected } from "../../engine/memory";
import { deadlineFor } from "../../engine/speed";
import type { Observation } from "../../engine/types";
import { fx } from "../../fx/feedback";
import { ActionBar, Button, Prompt } from "../ui";
import { useDev } from "../dev";
import type { ItemProps } from "./common";
import { useLockKey } from "./keys";

export function SpanItem({ item, trace, submit }: ItemProps<"span">) {
  const p = item.payload;
  const [phase, setPhase] = useState<"ready" | "watch" | "recall">("ready");
  const [lit, setLit] = useState<number | null>(null);
  const [taps, setTaps] = useState<number[]>([]);
  const [flash, setFlash] = useState<{ tile: number; n: number } | null>(null);

  const play = () => {
    setPhase("watch");
    trace.log("watch");
    p.sequence.forEach((tile, i) => {
      setTimeout(() => {
        setLit(tile);
        fx.note(i);
      }, 700 + i * 820);
      setTimeout(() => setLit(null), 700 + i * 820 + 520);
    });
    setTimeout(() => {
      setPhase("recall");
      trace.restart(); // recall time starts once the sequence finishes
      fx.whoosh();
    }, 700 + p.sequence.length * 820 + 200);
  };

  const tap = (tile: number) => {
    if (phase !== "recall" || taps.length >= p.sequence.length) return;
    setTaps([...taps, tile]);
    setFlash({ tile, n: taps.length });
    fx.note(taps.length);
    trace.log("tap", String(tile), { step: true });
  };
  const undo = () => {
    if (!taps.length) return;
    setTaps(taps.slice(0, -1));
    trace.log("undo", undefined, { revision: true });
    fx.remove();
  };
  const ready = phase === "recall" && taps.length === p.sequence.length;
  const lock = () => {
    if (!ready) return;
    fx.lock();
    const exp = spanExpected(p);
    trace.log("lock", taps.join(","));
    submit(taps.every((t, i) => t === exp[i]));
  };
  useLockKey(lock, ready);

  return (
    <div className="item item-span">
      <Prompt
        title={phase === "ready" ? "Memory span" : phase === "watch" ? "Watch closely…" : p.backward ? "Now tap them in REVERSE" : "Now tap them in order"}
        sub={phase === "ready" ? `${p.sequence.length} tiles will light up. Then repeat them ${p.backward ? "backwards — last one first" : "in the same order"}.` : undefined}
      />
      <div className={`span-grid size-${p.size} ${phase}`} style={{ gridTemplateColumns: `repeat(${p.size}, 1fr)` }}>
        {Array.from({ length: p.size * p.size }, (_, i) => {
          const order = taps.indexOf(i);
          return (
            <button
              key={i}
              className={`span-tile ${lit === i ? "lit" : ""} ${order >= 0 ? "tapped" : ""} ${flash?.tile === i ? "flash" : ""}`}
              onPointerDown={() => tap(i)}
              disabled={phase !== "recall"}
            >
              {order >= 0 && <span className="tap-order">{taps.lastIndexOf(i) + 1}</span>}
            </button>
          );
        })}
      </div>
      {phase === "ready" ? (
        <div className="center-row">
          <Button size="lg" onClick={play}>
            Show me ▶
          </Button>
        </div>
      ) : (
        <>
          <div className="span-progress">
            {p.sequence.map((_, i) => (
              <span key={i} className={i < taps.length ? "on" : ""} />
            ))}
            <button className="mini-btn" onClick={undo} disabled={!taps.length || phase !== "recall"}>
              Undo
            </button>
          </div>
          <ActionBar ready={ready} onLock={lock} />
        </>
      )}
    </div>
  );
}

export function SpeedItem({ item, trace, submit, hue }: ItemProps<"speed">) {
  const p = item.payload;
  const [phase, setPhase] = useState<"ready" | "count" | "run" | "done">("ready");
  const [count, setCount] = useState(3);
  const [idx, setIdx] = useState(0);
  const [level, setLevel] = useState(p.startLevel);
  const [verdict, setVerdict] = useState<"hit" | "miss" | null>(null);
  const obs = useRef<Observation[]>([]);
  const trialStart = useRef(0);
  const timer = useRef<number>(0);
  const dev = useDev();
  const noDeadline = dev.enabled && dev.noDeadline;
  const deadline = noDeadline ? 600000 : deadlineFor(level);

  const start = () => {
    setPhase("count");
    trace.log("start");
    [3, 2, 1].forEach((n, i) => setTimeout(() => {
      setCount(n);
      fx.tick();
    }, i * 600));
    setTimeout(() => {
      setPhase("run");
      fx.whoosh();
    }, 1800);
  };

  useEffect(() => {
    if (phase !== "run") return;
    trialStart.current = performance.now();
    timer.current = window.setTimeout(() => answer(null), deadline);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, idx]);

  const answer = (yes: boolean | null) => {
    if (phase !== "run" || verdict) return;
    clearTimeout(timer.current);
    const trial = p.trials[idx];
    const ok = yes !== null && yes === trial.present;
    const rt = Math.round(performance.now() - trialStart.current);
    obs.current.push({ a: SPEED_A, b: speedTrialB(level), c: 0.25, correct: ok });
    trace.log(yes === null ? "timeout" : yes ? "yes" : "no", `${idx}:${rt}:${ok ? 1 : 0}`, { step: true });
    setVerdict(ok ? "hit" : "miss");
    if (ok) fx.tick();
    else fx.remove();
    const nextLevel = Math.max(1, Math.min(9, level + (ok ? 1 : -1)));
    setTimeout(() => {
      setVerdict(null);
      if (idx + 1 >= p.trials.length) {
        setPhase("done");
        const hits = obs.current.filter((o) => o.correct).length;
        fx.lock();
        submit(hits / obs.current.length >= 0.75, { observations: obs.current });
      } else {
        setLevel(nextLevel);
        setIdx(idx + 1);
      }
    }, 260);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "f") answer(true);
      if (e.key === "ArrowRight" || e.key === "j") answer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const trial = p.trials[Math.min(idx, p.trials.length - 1)];
  return (
    <div className="item item-speed">
      <Prompt title="Symbol search" sub={phase === "ready" ? "Is either target symbol in the row? Answer before the ring closes — it speeds up as you go." : `${idx + 1} / ${p.trials.length}`} />
      {phase === "ready" && (
        <div className="center-col">
          <div className="speed-demo">
            <div className="targets">
              <span>⊕</span>
              <span>⊞</span>
            </div>
            <div className="row">
              {["⊗", "⧖", "⊕", "⌬", "⋈"].map((g, i) => (
                <span key={i} className={g === "⊕" ? "hint" : ""}>{g}</span>
              ))}
            </div>
            <p>⊕ is in the row → <b>Yes</b></p>
          </div>
          <Button size="lg" onClick={start}>
            I'm ready
          </Button>
        </div>
      )}
      {phase === "count" && <div className="countdown" key={count}>{count}</div>}
      {(phase === "run" || phase === "done") && (
        <div className={`speed-stage ${verdict ?? ""}`}>
          <svg className="speed-ring" viewBox="0 0 100 100" key={`${idx}-${level}`} style={{ visibility: noDeadline ? "hidden" : undefined }}>
            <circle cx="50" cy="50" r="46" className="ring-bg" />
            <circle cx="50" cy="50" r="46" className="ring-fg" style={{ animationDuration: `${deadline}ms`, stroke: `hsl(${hue} 90% 65%)` }} />
          </svg>
          <div className="targets">
            {trial.targets.map((t, i) => (
              <span key={i}>{t}</span>
            ))}
          </div>
          <div className="row" key={idx}>
            {trial.row.map((g, i) => (
              <span key={i} style={{ animationDelay: `${i * 25}ms` }}>
                {g}
              </span>
            ))}
          </div>
          <div className="yn">
            <button className="yn-btn yes" onPointerDown={() => answer(true)}>
              Yes <small>←</small>
            </button>
            <button className="yn-btn no" onPointerDown={() => answer(false)}>
              No <small>→</small>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
