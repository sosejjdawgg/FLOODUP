import { useMemo, useRef, useState } from "react";
import { allDomainEstimates, createSession, currentEstimate, nextItem, record, isFinished, syntheticResponse, type RawResponse, type Session } from "../engine/session";
import { DOMAIN_INFO } from "../engine/types";
import { fx } from "../fx/feedback";
import { useDev } from "./dev";
import { DomainHeat, Mascot, Trajectory } from "./Hud";
import { ItemPlayer } from "./ItemPlayer";

const CHEERS = ["Got it!", "Nice focus.", "Onward!", "Logged ✓", "Keep flowing", "Next one!", "Smooth.", "On it!"];

export function TestRunner({
  mode, seed, priorMean = 0, priorSd = 1, onFinish, onQuit, stage = 1, hue,
}: { mode: Session["mode"]; seed: number; priorMean?: number; priorSd?: number; onFinish: (s: Session) => void; onQuit: () => void; stage?: number; hue?: number }) {
  const dev = useDev();
  const [session, setSession] = useState(() => createSession(mode, seed, priorMean, priorSd, dev.enabled ? dev.testLength : 0));
  const [between, setBetween] = useState<string | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const item = useMemo(() => nextItem(session), [session]);
  const domains = useMemo(() => allDomainEstimates(session), [session]);
  const index = session.results.length;
  const liveId = useRef<string | null>(null);
  liveId.current = between ? null : item?.id ?? null;

  const onDone = (raw: RawResponse, forId = item?.id) => {
    // Ignore late callbacks from an item that has already been answered or skipped.
    if (!item || between || forId !== liveId.current) return;
    liveId.current = null;
    const next = record(session, item, raw);
    // The HUD updates immediately (live trajectory) while Pip covers the transition.
    setSession(next);
    setBetween(CHEERS[index % CHEERS.length]);
    setTimeout(() => {
      if (isFinished(next)) {
        fx.fanfare();
        onFinish(next);
      } else {
        setBetween(null);
        fx.whoosh();
      }
    }, 700);
  };

  /** Dev: answer every remaining item correctly and jump to results. */
  const finishAll = () => {
    let s = session;
    while (!isFinished(s)) {
      const it = nextItem(s)!;
      s = record(s, it, syntheticResponse(it, true));
    }
    fx.fanfare();
    onFinish(s);
  };

  const est = currentEstimate(session);
  return (
    <div className="runner">
      <header className="hud">
        <button className="icon-btn" onClick={() => setConfirmQuit(true)} aria-label="Quit">
          ✕
        </button>
        <div className="hud-center">
          <div className="progress">
            {session.plan.map((d, i) => (
              <span key={i} className={`pip ${i < index ? "done" : i === index ? "now" : ""}`} title={DOMAIN_INFO[d].name} />
            ))}
          </div>
          <Trajectory points={session.trajectory} total={session.plan.length} />
        </div>
        <DomainHeat values={domains} active={item?.domain} />
      </header>

      {dev.enabled && item && !between && (
        <div className="dev-bar">
          <span className="dev-badge">DEV</span>
          <button onClick={() => onDone(syntheticResponse(item, true))}>⚡ Solve</button>
          <button onClick={() => onDone(syntheticResponse(item, false))}>✗ Fail</button>
          <button onClick={() => onDone(syntheticResponse(item, false, true))}>⏭ Skip</button>
          <button onClick={finishAll}>⏩ Finish</button>
        </div>
      )}

      <main className="stage">
        {item && !between && (
          <div className="item-card" key={item.id}>
            <div className="item-meta">
              <span className="domain-chip">{DOMAIN_INFO[item.domain].glyph} {DOMAIN_INFO[item.domain].name}</span>
              <span className="count">{index + 1} / {session.plan.length}</span>
            </div>
            <ItemPlayer item={item} hue={session.style.hue} onDone={(r) => onDone(r, item.id)} debug={`θ ${est.theta.toFixed(2)} ± ${est.se.toFixed(2)} · IQ≈${Math.round(100 + 15 * est.theta)}`} />
          </div>
        )}
        {between && (
          <div className="between">
            <Mascot mood="happy" size={110} stage={stage} hue={hue} />
            <div className="between-text">{between}</div>
          </div>
        )}
      </main>

      {confirmQuit && (
        <div className="modal-scrim" onClick={() => setConfirmQuit(false)}>
          <div className="modal pop" onClick={(e) => e.stopPropagation()}>
            <Mascot mood="wow" size={80} stage={stage} hue={hue} />
            <h3>Leave this session?</h3>
            <p>Your progress on this run won't be scored.</p>
            <div className="modal-actions">
              <button className="btn btn-secondary btn-md" onClick={() => setConfirmQuit(false)}>
                <span className="btn-face">Keep going</span>
              </button>
              <button className="btn btn-danger btn-md" onClick={onQuit}>
                <span className="btn-face">Quit</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
