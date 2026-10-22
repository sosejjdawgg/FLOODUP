import { useEffect, useMemo, useState } from "react";
import type { ChatTurn } from "../engine/debrief";
import { contributions, decisionStyle, localInsights, scores, type Contribution } from "../engine/profile";
import type { Session } from "../engine/session";
import { DOMAIN_INFO, DOMAINS, type Domain, type ItemResult } from "../engine/types";
import { fx } from "../fx/feedback";
import { CellView, LinesCell } from "./Glyphs";
import { Confetti, Mascot, Trajectory } from "./Hud";
import { Button } from "./ui";

function useCountUp(target: number, ms = 1600) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - t, 4))));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function BellCurve({ iq, lo, hi }: { iq: number; lo: number; hi: number }) {
  const W = 320, H = 110;
  const x = (v: number) => ((Math.max(40, Math.min(160, v)) - 40) / 120) * W;
  const y = (v: number) => H - 8 - Math.exp(-0.5 * ((v - 100) / 15) ** 2) * (H - 20);
  const pts: string[] = [];
  for (let v = 40; v <= 160; v += 2) pts.push(`${x(v).toFixed(1)},${y(v).toFixed(1)}`);
  const band: string[] = [`${x(lo)},${H - 8}`];
  for (let v = lo; v <= hi; v += 1) band.push(`${x(v).toFixed(1)},${y(v).toFixed(1)}`);
  band.push(`${x(hi)},${H - 8}`);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="bell" aria-label="Distribution with your estimate">
      <polyline points={pts.join(" ")} className="bell-line" fill="none" />
      <polygon points={band.join(" ")} className="bell-band" />
      {[70, 85, 100, 115, 130].map((v) => (
        <g key={v}>
          <line x1={x(v)} x2={x(v)} y1={H - 8} y2={H - 4} className="bell-tick" />
          <text x={x(v)} y={H + 6} className="bell-label">{v}</text>
        </g>
      ))}
      <g className="bell-marker" transform={`translate(${x(iq)} 0)`}>
        <line y1={y(iq) - 4} y2={H - 8} />
        <circle cy={y(iq)} r={6} />
      </g>
    </svg>
  );
}

const DIFF_LABEL = (b: number) => (b < -1.2 ? "Easy" : b < 0 ? "Medium" : b < 1.2 ? "Hard" : "Expert");

function ContributionRow({ c }: { c: Contribution }) {
  const r = c.result;
  return (
    <div className="contrib-row">
      <span className={`res-dot ${r.correct ? "ok" : r.skipped ? "skip" : "bad"}`}>{r.correct ? "✓" : r.skipped ? "–" : "✗"}</span>
      <span className="contrib-label">{r.item.label}</span>
      <span className={`diff-pill d-${DIFF_LABEL(r.item.b).toLowerCase()}`}>{DIFF_LABEL(r.item.b)}</span>
      <span className="contrib-time">{(r.rtMs / 1000).toFixed(1)}s</span>
      <span className="contrib-bar" title={`${Math.round(c.weight * 100)}% of this domain's evidence`}>
        <span style={{ width: `${Math.max(4, c.weight * 100)}%` }} className={c.push >= 0 ? "up" : "down"} />
      </span>
      <span className="contrib-push">{c.push >= 0.05 ? "↑" : c.push <= -0.05 ? "↓" : "·"}</span>
    </div>
  );
}

function DomainCard({ d, s, contrib, delay }: { d: Domain; s: ReturnType<typeof scores>["domains"][Domain]; contrib: Contribution[]; delay: number }) {
  const [open, setOpen] = useState(false);
  if (!s) return null;
  const pos = (v: number) => `${((Math.max(55, Math.min(145, v)) - 55) / 90) * 100}%`;
  return (
    <div className={`domain-card ${open ? "open" : ""}`} style={{ animationDelay: `${delay}ms` }}>
      <button className="domain-head" onClick={() => { setOpen(!open); fx.tick(); }}>
        <span className={`domain-glyph g-${d}`}>{DOMAIN_INFO[d].glyph}</span>
        <span className="domain-name">
          {DOMAIN_INFO[d].name}
          <small>{DOMAIN_INFO[d].blurb}</small>
        </span>
        <span className="domain-score">{s.iq}</span>
        <span className="chev">{open ? "▴" : "▾"}</span>
      </button>
      <div className="domain-bar">
        <span className="ci" style={{ left: pos(s.ciLow), width: `calc(${pos(s.ciHigh)} - ${pos(s.ciLow)})`, animationDelay: `${delay + 200}ms` }} />
        <span className="mark" style={{ left: pos(s.iq), animationDelay: `${delay + 200}ms` }} />
        <span className="mid" style={{ left: pos(100) }} />
      </div>
      {open && (
        <div className="contrib">
          <p className="contrib-note">Items ranked by how much evidence they gave this estimate. ↑ pulled it up, ↓ pulled it down. Based on {s.n} item{s.n > 1 ? "s" : ""} — range {s.ciLow}–{s.ciHigh}.</p>
          {contrib.map((c, i) => <ContributionRow key={i} c={c} />)}
        </div>
      )}
    </div>
  );
}

function ReviewItem({ r, n }: { r: ItemResult; n: number }) {
  const [open, setOpen] = useState(false);
  const it = r.item;
  return (
    <div className={`review-item ${open ? "open" : ""}`}>
      <button className="review-head" onClick={() => setOpen(!open)}>
        <span className={`res-dot ${r.correct ? "ok" : r.skipped ? "skip" : "bad"}`}>{r.correct ? "✓" : r.skipped ? "–" : "✗"}</span>
        <span>#{n} · {it.label}</span>
        <span className="review-meta">{(r.rtMs / 1000).toFixed(1)}s · {r.revisions} rev</span>
      </button>
      {open && (
        <div className="review-body">
          {it.kind === "matrix" && <div className="review-answer"><span>Answer</span><CellView cell={it.payload.answer} size={64} /></div>}
          {it.kind === "lines" && <div className="review-answer"><span>Answer</span><LinesCell mask={it.payload.answer} size={64} /></div>}
          {it.kind === "sequence" && <div className="review-answer"><span>Answer</span><b>{it.payload.terms.join(", ")}, {it.payload.answer}</b></div>}
          <ul>{it.explain.map((e, i) => <li key={i}>{e}</li>)}</ul>
          <div className="trace-strip" title="Process trace">
            {r.events.filter((e) => e.type !== "dwell").slice(0, 40).map((e, i) => (
              <span key={i} className={`ev ev-${e.type}`} style={{ left: `${Math.min(100, (e.t / Math.max(1, r.rtMs)) * 100)}%` }} title={`${(e.t / 1000).toFixed(1)}s · ${e.type}`} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ClaudeDebrief({ session, apiKey, onOpenSettings }: { session: Session; apiKey: string; onOpenSettings: () => void }) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const send = async (history: ChatTurn[]) => {
    setBusy(true);
    setErr(null);
    // The SDK is loaded on demand so it never weighs down the test itself.
    const { askClaude, describeError } = await import("../engine/debrief");
    try {
      const reply = await askClaude(apiKey, session, history);
      setTurns([...history, { role: "assistant", text: reply }]);
      fx.select();
    } catch (e) {
      setErr(describeError(e));
      setTurns(history);
    } finally {
      setBusy(false);
    }
  };

  if (!apiKey)
    return (
      <div className="claude-card empty">
        <p>Add a Claude API key to have Claude analyse your process data and talk it through with you. Only the structured summary of this session is sent.</p>
        <Button variant="secondary" onClick={onOpenSettings}>Add API key</Button>
      </div>
    );

  return (
    <div className="claude-card">
      {turns.length === 0 && !busy && (
        <Button onClick={() => send([])}>✦ Start my Claude debrief</Button>
      )}
      <div className="chat">
        {turns.map((t, i) => (
          <div key={i} className={`bubble ${t.role}`}>
            {t.text.split(/\n+/).map((line, j) => <p key={j}>{line.replace(/^[-*]\s+/, "• ").replace(/\*\*(.+?)\*\*/g, "$1")}</p>)}
          </div>
        ))}
        {busy && <div className="bubble assistant typing"><span /><span /><span /></div>}
      </div>
      {err && <p className="error">{err}</p>}
      {turns.length > 0 && (
        <form
          className="chat-input"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim() || busy) return;
            const h: ChatTurn[] = [...turns, { role: "user", text: draft.trim() }];
            setTurns(h);
            setDraft("");
            void send(h);
          }}
        >
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask about your results…" disabled={busy} />
          <button className="btn btn-primary btn-sm" disabled={busy || !draft.trim()}><span className="btn-face">Send</span></button>
        </form>
      )}
    </div>
  );
}

export function Results({ session, apiKey, onHome, onRetake, onPractice, onOpenSettings, stage, hue }: { session: Session; apiKey: string; onHome: () => void; onRetake: () => void; onPractice: () => void; onOpenSettings: () => void; stage?: number; hue?: number }) {
  const sc = useMemo(() => scores(session), [session]);
  const contrib = useMemo(() => contributions(session), [session]);
  const style = useMemo(() => decisionStyle(session), [session]);
  const insights = useMemo(() => localInsights(session), [session]);
  const shown = useCountUp(sc.iq);
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setBurst(1), 1500);
    return () => clearTimeout(t);
  }, []);
  const correct = session.results.filter((r) => r.correct).length;

  return (
    <div className="results">
      <Confetti fire={burst} />
      <section className="hero-score card">
        <Mascot mood={burst ? "happy" : "wow"} size={84} stage={stage} hue={hue} />
        <p className="eyebrow">Your Aether estimate · {session.style.name}</p>
        <div className="big-score">{shown}</div>
        <p className="score-range">95% range <b>{sc.ciLow}–{sc.ciHigh}</b> · above ~{Math.round(sc.percentile)}% of people</p>
        <BellCurve iq={sc.iq} lo={sc.ciLow} hi={sc.ciHigh} />
        <p className="tiny">{correct} of {session.results.length} items solved · {Math.round((Date.now() - session.startedAt) / 60000)} min</p>
      </section>

      <section>
        <h3 className="section-title">Domains <small>tap to see which items shaped each estimate</small></h3>
        <div className="domains">
          {DOMAINS.map((d, i) => <DomainCard key={d} d={d} s={sc.domains[d]} contrib={contrib[d]} delay={300 + i * 120} />)}
        </div>
      </section>

      <section className="card">
        <h3 className="section-title">How your estimate moved</h3>
        <Trajectory points={session.trajectory} total={session.results.length} width={640} height={140} showAxis />
        <p className="tiny">The band is the uncertainty — watch it tighten as each item adds evidence.</p>
      </section>

      <section className="card style-card">
        <p className="eyebrow">Decision style</p>
        <h3>{style.persona}</h3>
        <p>{style.summary}</p>
        <div className="metrics">
          <div><b>{style.pace < 1 ? `${Math.round((1 - style.pace) * 100)}% faster` : `${Math.round((style.pace - 1) * 100)}% slower`}</b><span>than a typical solve</span></div>
          <div><b>{style.revisionsPerItem.toFixed(1)}</b><span>revisions / item</span></div>
          <div><b>{style.firstActionSec.toFixed(1)}s</b><span>before first move</span></div>
          <div><b>{Math.round(style.slipRate * 100)}%</b><span>slips on easier items</span></div>
        </div>
      </section>

      <section className="card debrief">
        <h3 className="section-title">Cognitive debrief</h3>
        <ul className="insights">
          {insights.map((t, i) => <li key={i} style={{ animationDelay: `${i * 90}ms` }}>{t}</li>)}
        </ul>
        <ClaudeDebrief session={session} apiKey={apiKey} onOpenSettings={onOpenSettings} />
        <div className="practice-cta">
          <Mascot mood="idle" size={56} stage={stage} hue={hue} />
          <div>
            <b>Targeted practice</b>
            <p>Five fresh, verified items aimed at the rule types that cost you most — with instant feedback.</p>
          </div>
          <Button onClick={onPractice}>Practice ▶</Button>
        </div>
      </section>

      <section>
        <h3 className="section-title">Item review</h3>
        <div className="review">
          {session.results.map((r, i) => <ReviewItem key={i} r={r} n={i + 1} />)}
        </div>
      </section>

      <p className="disclaimer">
        Aether IQ is an educational estimate built on procedurally generated items with provisional calibration. It is not a clinical or diagnostic instrument (such as the WAIS) and shouldn't be used for decisions about a person.
      </p>
      <div className="results-actions">
        <Button variant="secondary" onClick={onHome}>Home</Button>
        <Button onClick={onRetake}>New session</Button>
      </div>
    </div>
  );
}
