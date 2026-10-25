// The University Pass: a one-off unlock. Shown when a free allowance runs out, or from Settings.

import { useState } from "react";
import { CHECKOUT_URL, PASS_NAME, PRICE_LABEL } from "../config";
import { FREE, untilText, type Gate, type UsageKind } from "../engine/access";
import { isValidCode } from "../engine/unlockCode";
import { fx } from "../fx/feedback";
import { Confetti, Mascot } from "./Hud";
import { Button } from "./ui";

const REASON_TITLE: Record<UsageKind, string> = {
  full: "This week's free full assessment is used",
  quick: "Today's free quick estimate is used",
  pulseReplay: "Pulse replays are part of the Pass",
  lesson: "You've used today's 3 free lessons",
  word: "You've played today's 20 free word games",
  practice: "Today's free practice set is used",
};

const PERKS = [
  ["🧠", "Unlimited full assessments", "Free plan: one a week"],
  ["⚡", "Unlimited quick estimates & practice sets", "Free plan: one of each a day"],
  ["📖", "Every lesson, every word game, any time", "Free plan: 3 lessons + 20 games a day"],
  ["💓", "Replay your daily Pulse", "Keep training after today's reading"],
  ["🎓", "Graduate badge for every player on this device", "Plus our thanks for supporting the app"],
];

export function Paywall({ reason, gate, stage, hue, onClose, onUnlock }: { reason: UsageKind | null; gate?: Gate; stage: number; hue?: number; onClose: () => void; onUnlock: (code: string) => void }) {
  const [codeOpen, setCodeOpen] = useState(!CHECKOUT_URL);
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);
  const [done, setDone] = useState(false);

  const redeem = () => {
    if (!isValidCode(code)) {
      setError(true);
      fx.miss();
      setTimeout(() => setError(false), 600);
      return;
    }
    fx.fanfare();
    setDone(true);
    onUnlock(code.trim().toUpperCase());
  };

  if (done)
    return (
      <div className="modal-scrim">
        <Confetti fire={1} />
        <div className="modal paywall pop">
          <Mascot stage={Math.max(stage, 1)} hue={hue} size={110} mood="happy" say="Welcome, graduate!" />
          <h2 className="pass-title">You're enrolled! 🎓</h2>
          <p>The {PASS_NAME} is active on this device, forever. Every test, lesson and game is now unlimited.</p>
          <Button size="lg" onClick={onClose}>Let's learn</Button>
        </div>
      </div>
    );

  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal paywall pop" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose} aria-label="Close">✕</button>
        <Mascot stage={stage} hue={hue} size={84} mood={reason ? "think" : "happy"} />
        {reason ? (
          <>
            <h3>{REASON_TITLE[reason]}</h3>
            {gate?.nextAt && <p className="pay-next">Next free one in <b>{untilText(gate.nextAt)}</b>, or skip the wait for good.</p>}
          </>
        ) : (
          <h3>Join IQ University</h3>
        )}

        <div className="pass-ticket">
          <div className="ticket-top">
            <span className="ticket-badge">🎓 {PASS_NAME}</span>
            <span className="ticket-price">{PRICE_LABEL}</span>
          </div>
          <p className="ticket-sub">Pay once. Unlocked forever. No subscription.</p>
          <ul className="perks">
            {PERKS.map(([icon, title, sub]) => (
              <li key={title}><span className="perk-icon">{icon}</span><span><b>{title}</b><small>{sub}</small></span></li>
            ))}
          </ul>
        </div>

        {CHECKOUT_URL ? (
          <Button size="lg" className="pay-cta" onClick={() => { window.open(CHECKOUT_URL, "_blank", "noopener"); setCodeOpen(true); }}>
            Unlock forever · {PRICE_LABEL}
          </Button>
        ) : (
          <p className="tiny">In-app checkout isn't set up in this build yet. If you have an unlock code, enter it below.</p>
        )}

        {codeOpen ? (
          <div className={`code-entry ${error ? "shake" : ""}`}>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="AIQ-XXXXX-XXXXX-XXXXX" autoCapitalize="characters" spellCheck={false} onKeyDown={(e) => e.key === "Enter" && redeem()} />
            <Button size="sm" onClick={redeem} disabled={code.trim().length < 15}>Redeem</Button>
          </div>
        ) : (
          <button className="skip-link" onClick={() => setCodeOpen(true)}>I have an unlock code</button>
        )}
        {error && <p className="error">That code isn't valid. Check for typos.</p>}

        <p className="free-note">
          Always free: {FREE.full.limit} full assessment a week, {FREE.quick.limit} quick estimate, {FREE.lesson.limit} lessons, {FREE.word.limit} word games, a practice set and your daily Pulse every day.
        </p>
        <button className="skip-link" onClick={onClose}>Maybe later</button>
      </div>
    </div>
  );
}
