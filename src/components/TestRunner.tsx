import { useMemo, useState } from "react";
import { allDomainEstimates, createSession, nextItem, record, isFinished, type RawResponse, type Session } from "../engine/session";
import { DOMAIN_INFO } from "../engine/types";
import { fx } from "../fx/feedback";
import { DomainHeat, Mascot, Trajectory } from "./Hud";
import { ItemPlayer } from "./ItemPlayer";

const CHEERS = ["Got it!", "Nice focus.", "Onward!", "Logged ✓", "Keep flowing", "Next one!", "Smooth.", "On it!"];

export function TestRunner({
  mode, seed, priorMean = 0, priorSd = 1, onFinish, onQuit,
}: { mode: Session["mode"]; seed: number; priorMean?: number; priorSd?: number; onFinish: (s: Session) => void; onQuit: () => void }) {
  const [session, setSession] = useState(() => createSession(mode, seed, priorMean, priorSd));
  const [between, setBetween] = useState<string | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const item = useMemo(() => nextItem(session), [session]);
  const domains = useMemo(() => allDomainEstimates(session), [session]);
  const index = session.results.length;

  const onDone = (raw: RawResponse) => {
    if (!item) return;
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

      <main className="stage">
        {item && !between && (
          <div className="item-card" key={item.id}>
            <div className="item-meta">
              <span className="domain-chip">{DOMAIN_INFO[item.domain].glyph} {DOMAIN_INFO[item.domain].name}</span>
              <span className="count">{index + 1} / {session.plan.length}</span>
            </div>
            <ItemPlayer item={item} hue={session.style.hue} onDone={onDone} />
          </div>
        )}
        {between && (
          <div className="between">
            <Mascot mood="happy" size={110} />
            <div className="between-text">{between}</div>
          </div>
        )}
      </main>

      {confirmQuit && (
        <div className="modal-scrim" onClick={() => setConfirmQuit(false)}>
          <div className="modal pop" onClick={(e) => e.stopPropagation()}>
            <Mascot mood="wow" size={80} />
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
