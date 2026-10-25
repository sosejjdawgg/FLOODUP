import { useMemo, useState } from "react";
import type { RawResponse, Session } from "../engine/session";
import { longTerm, streak, today, type Profile, type Store } from "../engine/storage";
import { levelOf, stageOf, stageProgress, STAGES, XP } from "../engine/progress";
import { LESSONS } from "../content/lessons";
import { ALL_WORDS } from "../content/vocab";
import type { SessionStyle } from "../engine/style";
import type { Item } from "../engine/types";
import { toIQ } from "../engine/irt";
import { fx } from "../fx/feedback";
import { CellView, LinesCell } from "./Glyphs";
import { Confetti, Mascot, Trajectory } from "./Hud";
import { ItemPlayer } from "./ItemPlayer";
import { Polycube } from "./Polycube";
import { Button, Toggle } from "./ui";
import { TrainingCalendar } from "./TrainingCalendar";
import { untilText, type Gate } from "../engine/access";
import { PASS_NAME, PRICE_LABEL } from "../config";

export function Logo() {
  return (
    <div className="logo">
      <svg viewBox="0 0 64 64" width="44" height="44">
        <rect x="6" y="6" width="24" height="24" rx="7" fill="var(--accent)" />
        <circle cx="46" cy="18" r="12" fill="var(--accent-2)" />
        <path d="M18 36 L30 58 H6 Z" fill="var(--accent-3)" />
        <rect x="36" y="36" width="20" height="20" rx="4" fill="none" stroke="var(--accent)" strokeWidth="4" transform="rotate(45 46 46)" />
      </svg>
      <span className="logo-text">
        <span>Aether<b>IQ</b></span>
        <small>University</small>
      </span>
    </div>
  );
}

function Allowance({ g, premium, per }: { g: Gate; premium: boolean; per: string }) {
  if (premium) return <span className="allow-chip pass">🎓 Unlimited</span>;
  if (g.ok) return <span className="allow-chip">{g.left} free {per}</span>;
  return <span className="allow-chip out">🔒 Free again in {untilText(g.nextAt)}</span>;
}

const FEATURES = [
  { icon: "✋", title: "Build, don't just pick", text: "Construct answers with drag, twist and pinch." },
  { icon: "〰", title: "Live trajectory", text: "Watch your estimate settle as you go." },
  { icon: "⏱", title: "Process trace", text: "How you solve matters, not only what." },
  { icon: "∞", title: "Never the same test", text: "Every item generated and verified on the fly." },
  { icon: "✦", title: "Claude debrief", text: "A conversation about how you think." },
];

export function Home({
  profile, onStart, onPulse, onSettings, hasPractice, onPractice, onProfiles, onLearn, onLesson, version, onVersionTap, premium, gates, onPass,
}: {
  premium: boolean; gates: Record<"full" | "quick" | "practice" | "lesson", Gate>; onPass: () => void;
  profile: Profile; onStart: (m: "standard" | "quick") => void; onPulse: () => void; onSettings: () => void; hasPractice: boolean; onPractice: () => void;
  onProfiles: () => void; onLearn: () => void; onLesson: (id: string) => void; version: string; onVersionTap: () => void;
}) {
  const st = streak(profile.pulses);
  const lt = longTerm(profile);
  const doneToday = profile.pulses.some((p) => p.date === today());
  const prog = stageProgress(profile.xp);
  const wordsDone = ALL_WORDS.filter((w) => profile.words[w.id]).length;
  const lessonStars = LESSONS.reduce((s, l) => s + (profile.lessons[l.id] ?? 0), 0);
  const greet = useMemo(() => {
    const h = new Date().getHours();
    const tod = h < 12 ? "Good morning" : h < 18 ? "Hey" : "Evening";
    return prog.stage === 0 ? `*wobble* (${profile.name}, help me hatch!)` : `${tod}, ${profile.name}!`;
  }, [profile.name, prog.stage]);
  return (
    <div className="home">
      <header className="home-top">
        <Logo />
        <div className="home-top-right">
          <button className="profile-chip" onClick={onProfiles} aria-label="Switch player">
            <Mascot stage={prog.stage} hue={profile.hue} size={30} />
            <span>{profile.name}</span>
            {premium && <span className="grad-badge" title="University Pass graduate">🎓</span>}
          </button>
          <button className="icon-btn" onClick={onSettings} aria-label="Settings">⚙</button>
        </div>
      </header>
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow hero-eyebrow">Your pocket IQ University</p>
          <h1>
            Understand your <span className="shimmer">mind</span>.<br />
            Grow it on <span className="shimmer alt">purpose</span>.
          </h1>
          <p>Take a real adaptive IQ test, learn the concepts behind every puzzle, then train exactly where you'll grow.</p>
        </div>
        <div className="hero-art">
          <div className="orbit">
            <div className="orbit-item o1"><CellView cell={{ shape: "star", count: 1, rot: 0, tone: 0, size: 2 }} size={64} /></div>
            <div className="orbit-item o2"><LinesCell mask={0b100100100110} size={60} /></div>
            <div className="orbit-item o3"><Polycube cubes={[[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1], [2, 1, 1]]} rot={[1, 0, 0, 0, 1, 0, 0, 0, 1]} size={74} /></div>
          </div>
          <Mascot mood="idle" size={130} say={greet} stage={prog.stage} hue={profile.hue} />
        </div>
      </section>

      <section className="evo-card card">
        <div className="evo-info">
          <span className="lv-badge">Lv {levelOf(profile.xp)}</span>
          <div>
            <b>{STAGES[prog.stage].name}</b>
            <span className="tiny">{STAGES[prog.stage].blurb}</span>
          </div>
        </div>
        <div className="xp-bar"><span style={{ width: `${Math.max(3, prog.frac * 100)}%` }} /></div>
        <span className="tiny xp-text">{prog.next ? `${prog.into} / ${prog.span} XP · evolves into ${prog.next.name}` : `${profile.xp} XP · fully evolved`}</span>
      </section>

      <section className="pillars">
        <div className="pillar"><span>🧠</span><b>Measure</b><small>Understand your capabilities</small></div>
        <div className="pillar"><span>🎓</span><b>Learn</b><small>Master the concepts</small></div>
        <div className="pillar"><span>🌱</span><b>Grow</b><small>Targeted training</small></div>
      </section>

      <section className="modes">
        <button className={`mode-card primary ${gates.full.ok ? "" : "locked"}`} onClick={() => { fx.select(); onStart("standard"); }}>
          <span className="mode-badge">Full</span>
          <Allowance g={gates.full} premium={premium} per="this week" />
          <h3>Full assessment</h3>
          <p>18 adaptive items across 5 domains · ~20 min · +{XP.fullTest} XP</p>
          <span className="mode-go">{gates.full.ok ? "Start ▶" : "Unlock ▶"}</span>
        </button>
        <button className={`mode-card ${gates.quick.ok ? "" : "locked"}`} onClick={() => { fx.select(); onStart("quick"); }}>
          <span className="mode-badge">Quick</span>
          <Allowance g={gates.quick} premium={premium} per="today" />
          <h3>Quick estimate</h3>
          <p>10 items · ~8 min · +{XP.quickTest} XP</p>
          <span className="mode-go">{gates.quick.ok ? "Start ▶" : "Unlock ▶"}</span>
        </button>
        <button className="mode-card pulse" onClick={() => { fx.select(); onPulse(); }}>
          <span className="mode-badge">{st > 0 ? `🔥 ${st} day${st > 1 ? "s" : ""}` : "Daily"}</span>
          <h3>Pulse</h3>
          <p>{doneToday ? "Done today ✓ · see your long-term trend" : `5 items · 90 seconds · +${XP.pulse} XP`}</p>
          {lt && <span className="mode-go">Long-term ≈ {Math.round(toIQ(lt.theta))}</span>}
        </button>
        {hasPractice && (
          <button className={`mode-card practice ${gates.practice.ok ? "" : "locked"}`} onClick={() => { fx.select(); onPractice(); }}>
            <span className="mode-badge">Grow</span>
            <Allowance g={gates.practice} premium={premium} per="today" />
            <h3>Targeted growth</h3>
            <p>Five fresh puzzles aimed at your weakest rules from the last session</p>
          </button>
        )}
      </section>

      {premium ? (
        <section className="pass-strip owned">
          <span className="pass-strip-icon">🎓</span>
          <div><b>{PASS_NAME} active</b><span className="tiny">Everything unlimited, forever. Thank you!</span></div>
        </section>
      ) : (
        <button className="pass-strip" onClick={() => { fx.select(); onPass(); }}>
          <span className="pass-strip-icon">🎓</span>
          <div>
            <b>{PASS_NAME} · {PRICE_LABEL} once</b>
            <span className="tiny">Unlimited tests, lessons and games. Unlocked forever.</span>
          </div>
          <span className="pass-strip-go">▶</span>
        </button>
      )}

      <section className="study-teaser">
        <div className="study-teaser-head">
          <div>
            <p className="eyebrow">IQ University · Revision</p>
            <h3>Study Hall</h3>
            <p className="tiny">Learn the concepts behind every IQ puzzle, master the vocabulary, earn stars and evolve Pip.</p>
            {!premium && <p className={`allowance ${gates.lesson.ok ? "" : "out"}`}>{gates.lesson.ok ? `${gates.lesson.left} of ${gates.lesson.limit} free lessons left today` : `Free lessons used · back in ${untilText(gates.lesson.nextAt)}`}</p>}
          </div>
          <Button onClick={onLearn}>Open ▶</Button>
        </div>
        <div className="teaser-stats">
          <span><b>{lessonStars}</b>/{LESSONS.length * 3} ★ lessons</span>
          <span><b>{wordsDone}</b>/{ALL_WORDS.length} words</span>
        </div>
        <div className="lesson-strip">
          {LESSONS.map((l) => (
            <button key={l.id} className="lesson-chip" onClick={() => { fx.select(); onLesson(l.id); }}>
              <span className={`lesson-icon g-${l.domain}`}>{l.icon}</span>
              <span>{l.title}</span>
              <small>{profile.lessons[l.id] === undefined ? "NEW" : "★".repeat(profile.lessons[l.id]) || "☆"}</small>
            </button>
          ))}
        </div>
      </section>

      <TrainingCalendar profile={profile} />

      <section className="features">
        {FEATURES.map((f, i) => (
          <div className="feature" key={f.title} style={{ animationDelay: `${200 + i * 80}ms` }}>
            <span className="feature-icon">{f.icon}</span>
            <b>{f.title}</b>
            <span>{f.text}</span>
          </div>
        ))}
      </section>
      <p className="disclaimer">An educational estimate, not a clinical assessment. Your process data stays on this device.</p>
      <button className="version-tag" onClick={onVersionTap}>{version}</button>
    </div>
  );
}

const INTRO_SLIDES = [
  { mood: "happy" as const, title: "Some answers you pick. Some you build.", text: "When a canvas appears, construct the answer: drag shapes in, twist to rotate, pinch to resize, draw lines, load scales." },
  { mood: "think" as const, title: "The test adapts to you.", text: "Items get harder or easier as you go. Missing some is expected. Take your time; there's no clock except on the speed round." },
  { mood: "wow" as const, title: "Watch it learn.", text: "The curve at the top is your live estimate, and its band shrinks as evidence arrives. No answers are revealed until the end." },
];

export function Intro({ style, mode, onGo, onBack }: { style: SessionStyle; mode: string; onGo: () => void; onBack: () => void }) {
  const [i, setI] = useState(0);
  const slide = INTRO_SLIDES[i];
  return (
    <div className="intro">
      <button className="icon-btn back" onClick={onBack} aria-label="Back">←</button>
      <div className="intro-card card pop" key={i}>
        <Mascot mood={slide.mood} size={110} />
        <h2>{slide.title}</h2>
        <p>{slide.text}</p>
        <div className="dots">
          {INTRO_SLIDES.map((_, j) => <span key={j} className={j === i ? "on" : ""} />)}
        </div>
      </div>
      <div className="style-reveal">
        <span className="swatch" style={{ background: `linear-gradient(135deg, ${style.accent}, ${style.accent2}, ${style.accent3})` }} />
        <div>
          <small>This session's visual language</small>
          <b>{style.name}</b>
        </div>
        <span className="tiny">Same rules, unique look: {mode === "quick" ? "quick" : "full"} mode</span>
      </div>
      <div className="intro-actions">
        {i < INTRO_SLIDES.length - 1 ? (
          <Button size="lg" onClick={() => setI(i + 1)}>Next</Button>
        ) : (
          <Button size="lg" onClick={onGo}>Let's go! ▶</Button>
        )}
      </div>
    </div>
  );
}

export function Practice({ items, hue, onExit, onCorrect }: { items: Item[]; hue: number; onExit: () => void; onCorrect?: () => void }) {
  const [i, setI] = useState(0);
  const [result, setResult] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [burst, setBurst] = useState(0);
  const item = items[i];
  const done = i >= items.length;

  const onDone = (r: RawResponse) => {
    setResult(r.correct);
    if (r.correct) {
      setScore((s) => s + 1);
      setBurst((b) => b + 1);
      onCorrect?.();
      fx.success();
    } else fx.miss();
  };

  if (done)
    return (
      <div className="practice-end">
        <Confetti fire={score >= items.length - 1 ? 1 : 0} />
        <Mascot mood={score >= items.length / 2 ? "happy" : "think"} size={120} />
        <h2>{score} / {items.length}</h2>
        <p>{score === items.length ? "Flawless. Those rule types are yours now." : score >= items.length / 2 ? "Solid progress. Patterns are sticking." : "Tough set — these are exactly the ones worth repeating."}</p>
        <Button size="lg" onClick={onExit}>Done</Button>
      </div>
    );

  return (
    <div className="runner practice">
      <Confetti fire={burst} />
      <header className="hud">
        <button className="icon-btn" onClick={onExit} aria-label="Exit">✕</button>
        <div className="hud-center">
          <div className="progress">
            {items.map((_, j) => <span key={j} className={`pip ${j < i ? "done" : j === i ? "now" : ""}`} />)}
          </div>
          <span className="practice-label">Practice · instant feedback</span>
        </div>
        <span className="score-chip">★ {score}</span>
      </header>
      <main className="stage">
        {result === null ? (
          <div className="item-card" key={item.id}>
            <ItemPlayer item={item} hue={hue} onDone={onDone} practice />
          </div>
        ) : (
          <div className={`feedback card pop ${result ? "good" : "bad"}`}>
            <Mascot mood={result ? "happy" : "think"} size={96} />
            <h2>{result ? "Nailed it!" : "Not quite — here's the rule"}</h2>
            {item.kind === "matrix" && <CellView cell={item.payload.answer} size={90} />}
            {item.kind === "lines" && <LinesCell mask={item.payload.answer} size={90} />}
            {item.kind === "sequence" && <div className="seq-answer">{item.payload.terms.join(", ")}, <b>{item.payload.answer}</b></div>}
            <ul>{item.explain.map((e, j) => <li key={j}>{e}</li>)}</ul>
            <Button size="lg" onClick={() => { setResult(null); setI(i + 1); }}>{i + 1 < items.length ? "Next ▶" : "Finish"}</Button>
          </div>
        )}
      </main>
    </div>
  );
}

export function Pulse({ profile, onRun, onBack }: { profile: Profile; onRun: () => void; onBack: () => void }) {
  const st = streak(profile.pulses);
  const lt = longTerm(profile);
  const doneToday = profile.pulses.some((p) => p.date === today());
  const hist = profile.pulses.slice(-30);
  const stage = stageOf(profile.xp);
  const week = useMemo(() => {
    const days: { label: string; done: boolean }[] = [];
    const d = new Date();
    d.setDate(d.getDate() - 6);
    for (let i = 0; i < 7; i++) {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      days.push({ label: "SMTWTFS"[d.getDay()], done: profile.pulses.some((p) => p.date === key) });
      d.setDate(d.getDate() + 1);
    }
    return days;
  }, [profile.pulses]);
  return (
    <div className="pulse-screen">
      <button className="icon-btn back" onClick={onBack} aria-label="Back">←</button>
      <div className="card pulse-hero pop">
        <Mascot mood={doneToday ? "happy" : "idle"} size={96} stage={stage} hue={profile.hue} />
        <h2>Daily Pulse</h2>
        <p>Five quick items a day. The full test is a snapshot; Pulse tracks your state and slow change over weeks.</p>
        <div className="week">
          {week.map((d, i) => (
            <div key={i} className={`day ${d.done ? "done" : ""} ${i === 6 ? "today" : ""}`}>
              <span className="flame">{d.done ? "🔥" : "·"}</span>
              <small>{d.label}</small>
            </div>
          ))}
        </div>
        <p className="streak">{st > 0 ? `${st}-day streak` : "Start a streak today"}</p>
        <Button size="lg" onClick={onRun}>{doneToday ? "Play again (not saved) 🎓" : "Start today's pulse ▶"}</Button>
      </div>
      <div className="card">
        <h3 className="section-title">Long-term estimate</h3>
        {lt ? (
          <>
            <div className="lt-row">
              <span className="lt-score">{Math.round(toIQ(lt.theta))}</span>
              <span className="tiny">± {Math.round(1.96 * lt.se * 15)} · from {lt.n} reading{lt.n > 1 ? "s" : ""}, recent days weigh more</span>
            </div>
            {hist.length > 1 && <Trajectory points={hist.map((p) => ({ theta: p.theta, se: p.se }))} total={hist.length - 1} width={600} height={110} showAxis />}
          </>
        ) : (
          <p className="tiny">Complete a pulse or a full assessment to start your long-term profile.</p>
        )}
      </div>
    </div>
  );
}

export function PulseResult({ session, onDone }: { session: Session; onDone: () => void }) {
  const est = session.trajectory[session.trajectory.length - 1];
  const correct = session.results.filter((r) => r.correct).length;
  return (
    <div className="practice-end">
      <Confetti fire={1} />
      <Mascot mood="happy" size={110} />
      <p className="eyebrow">Today's reading</p>
      <h2>{Math.round(toIQ(est.theta))} <small>± {Math.round(1.96 * est.se * 15)}</small></h2>
      <p>{correct} / {session.results.length} solved. One day is noisy; your long-term estimate blends many.</p>
      <Button size="lg" onClick={onDone}>See trend</Button>
    </div>
  );
}

export function Settings({ store, onChange, onClose, onClear, onPass }: { store: Store; onChange: (s: Store["settings"]) => void; onClose: () => void; onClear: () => void; onPass: () => void }) {
  const s = store.settings;
  const [key, setKey] = useState(s.apiKey);
  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal settings pop" onClick={(e) => e.stopPropagation()}>
        <h3>Settings</h3>
        <div className={`settings-pass ${store.pass.active ? "owned" : ""}`}>
          <span>🎓</span>
          <div>
            <b>{PASS_NAME}</b>
            <small>{store.pass.active ? `Active since ${store.pass.since ?? "purchase"} · unlocked forever` : `Free plan · unlock everything for ${PRICE_LABEL}, once`}</small>
          </div>
          {!store.pass.active && <Button size="sm" onClick={onPass}>Unlock</Button>}
        </div>
        <Toggle label="Sound" on={s.sound} onChange={(v) => onChange({ ...s, sound: v })} />
        <Toggle label="Haptics" on={s.haptics} onChange={(v) => onChange({ ...s, haptics: v })} />
        <Toggle label="Reduce motion" on={s.reducedMotion} onChange={(v) => onChange({ ...s, reducedMotion: v })} />
        <label className="field">
          <span>Claude API key (for the conversational debrief)</span>
          <input type="password" value={key} placeholder="sk-ant-…" onChange={(e) => setKey(e.target.value)} onBlur={() => onChange({ ...s, apiKey: key.trim() })} />
          <small>Stored only in this browser. Sent only to the Claude API, and only when you start a debrief.</small>
        </label>
        <div className="modal-actions">
          <Button variant="danger" size="sm" onClick={() => { if (confirm("Delete ALL players, history and settings on this device?")) onClear(); }}>Delete all players &amp; data</Button>
          <Button size="sm" onClick={() => { onChange({ ...s, apiKey: key.trim() }); onClose(); }}>Done</Button>
        </div>
      </div>
    </div>
  );
}
