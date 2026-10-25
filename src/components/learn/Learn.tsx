import { useEffect, useMemo, useState } from "react";
import { LESSONS, type Lesson } from "../../content/lessons";
import { ALL_WORDS, SHEETS, type Sheet, type Word } from "../../content/vocab";
import { buildItem } from "../../engine/bank";
import { hashSeed } from "../../engine/rng";
import type { Profile } from "../../engine/storage";
import type { Item } from "../../engine/types";
import { DOMAIN_INFO } from "../../engine/types";
import { stageOf } from "../../engine/progress";
import { fx } from "../../fx/feedback";
import { Confetti, Mascot } from "../Hud";
import { ItemPlayer } from "../ItemPlayer";
import { Button } from "../ui";
import { GAME_NAMES, WordGame, WordVisual, gameFor, type GameKind } from "./WordGames";
import { XLines, XRay } from "./XRay";

const Stars = ({ n, of = 3 }: { n: number; of?: number }) => (
  <span className="stars">{Array.from({ length: of }, (_, i) => <span key={i} className={i < n ? "on" : ""}>★</span>)}</span>
);

function Ring({ frac, size = 64, label }: { frac: number; size?: number; label: string }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" width={size} height={size}>
        <circle cx="32" cy="32" r={r} className="ring-track" />
        <circle cx="32" cy="32" r={r} className="ring-fill" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, frac))} />
      </svg>
      <span>{label}</span>
    </div>
  );
}

// ─────────────────────────── Hub ───────────────────────────

export function StudyHall({ profile, onBack, onSheet, onLesson }: { profile: Profile; onBack: () => void; onSheet: (id: string) => void; onLesson: (id: string) => void }) {
  const wordsDone = ALL_WORDS.filter((w) => profile.words[w.id]).length;
  const starTotal = LESSONS.reduce((s, l) => s + (profile.lessons[l.id] ?? 0), 0);
  const frac = (wordsDone / ALL_WORDS.length + starTotal / (LESSONS.length * 3)) / 2;
  return (
    <div className="study">
      <button className="icon-btn back" onClick={onBack} aria-label="Back">←</button>
      <header className="study-head card pop">
        <Mascot mood="think" size={84} stage={stageOf(profile.xp)} hue={profile.hue} />
        <div>
          <p className="eyebrow">IQ University</p>
          <h2>Study Hall</h2>
        </div>
        <Ring frac={frac} label={`${Math.round(frac * 100)}%`} />
        <p className="tiny study-blurb">Learn every puzzle type with worked examples, and master the vocabulary with quick games.</p>
      </header>

      <h3 className="section-title">Puzzle lessons <small>{starTotal}/{LESSONS.length * 3} ★</small></h3>
      <div className="lesson-grid">
        {LESSONS.map((l, i) => {
          const stars = profile.lessons[l.id];
          return (
            <button key={l.id} className="lesson-card" style={{ animationDelay: `${i * 50}ms` }} onClick={() => { fx.select(); onLesson(l.id); }}>
              <span className={`lesson-icon g-${l.domain}`}>{l.icon}</span>
              <b>{l.title}</b>
              <span className="tiny">{l.tagline}</span>
              {stars === undefined ? <span className="new-tag">NEW</span> : <Stars n={stars} />}
            </button>
          );
        })}
      </div>

      <h3 className="section-title">Vocabulary <small>{wordsDone}/{ALL_WORDS.length} words mastered</small></h3>
      <div className="sheet-grid">
        {SHEETS.map((s, i) => {
          const done = s.words.filter((w) => profile.words[w.id]).length;
          return (
            <button key={s.id} className={`sheet-card ${done === s.words.length ? "complete" : ""}`} style={{ animationDelay: `${i * 50}ms` }} onClick={() => { fx.select(); onSheet(s.id); }}>
              <span className="sheet-icon">{s.icon}</span>
              <span className="sheet-text">
                <b>{s.title}</b>
                <span className="tiny">{s.blurb}</span>
              </span>
              <span className="sheet-progress">
                <span className="bar"><span style={{ width: `${(done / s.words.length) * 100}%` }} /></span>
                <small>{done === s.words.length ? "✓ Mastered" : `${done}/${s.words.length}`}</small>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────── Vocabulary ───────────────────────────

function WordModal({ word, profile, onClose, onDone, onNext, locked, onLocked }: { word: Word; profile: Profile; onClose: () => void; onDone: (id: string) => void; onNext?: () => void; locked?: boolean; onLocked?: () => void }) {
  const [round, setRound] = useState(profile.words[word.id] ?? 0);
  const [state, setState] = useState<"play" | "won" | "lost">("play");
  const [burst, setBurst] = useState(0);
  const firstTime = !profile.words[word.id];
  const kind = gameFor(word, round);
  return (
    <div className="modal-scrim" onClick={onClose}>
      <Confetti fire={burst} />
      <div className="modal word-modal pop" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose} aria-label="Close">✕</button>
        <h2 className="word-term">{word.term}{profile.words[word.id] ? <span className="word-star">★</span> : null}</h2>
        <WordVisual k={word.visual} />
        <p className="word-def">{word.def}</p>
        <p className="word-sentence">“{word.sentence}”</p>
        <div className="word-play">
          {state === "play" && locked && (
            <div className="locked-game">
              <span className="lock-big">🔒</span>
              <b>Today's free word games are used</b>
              <span className="tiny">You can still read every word. Games refill at midnight, or unlock them for good.</span>
              <Button size="sm" onClick={onLocked}>See the University Pass</Button>
            </div>
          )}
          {state === "play" && !locked && (
            <WordGame
              key={`${word.id}-${round}`}
              word={word}
              kind={kind}
              onResult={(ok) => {
                if (ok) {
                  setState("won");
                  setBurst((b) => b + 1);
                  onDone(word.id);
                } else setState("lost");
              }}
            />
          )}
          {state === "won" && (
            <div className="won pop">
              <span className="big-star">★</span>
              <b>{firstTime ? "Word mastered!" : "Nice, still got it!"}</b>
              <span className="xp-float">+{firstTime ? 8 : 2} XP</span>
            </div>
          )}
          {state === "lost" && (
            <div className="lost pop">
              <b>So close! The answer is above, so give it another go.</b>
            </div>
          )}
        </div>
        {state !== "play" && (
          <div className="modal-actions">
            <Button variant="secondary" size="sm" onClick={() => { setRound(round + 1); setState("play"); }}>
              {state === "lost" ? "Try again" : `Play: ${GAME_NAMES[gameFor(word, round + 1)]}`}
            </Button>
            {onNext && <Button size="sm" onClick={onNext}>Next word →</Button>}
          </div>
        )}
      </div>
    </div>
  );
}

function SheetQuiz({ sheet, onExit, onDone, wordsLeft = null, onLocked }: { sheet: Sheet; onExit: () => void; onDone: (id: string) => void; wordsLeft?: number | null; onLocked?: () => void }) {
  const order = useMemo(() => [...sheet.words].sort(() => Math.random() - 0.5), [sheet.id]);
  const games = useMemo(() => order.map((w, i) => gameFor(w, i)), [order]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const outOfGames = wordsLeft === 0 && i < order.length;
  if (i >= order.length || outOfGames)
    return (
      <div className="practice-end">
        <Confetti fire={!outOfGames && score >= order.length - 1 ? 1 : 0} />
        {outOfGames && <p className="allowance out">That was today's last free word game. Your progress is saved.</p>}
        {outOfGames && onLocked && <Button variant="secondary" onClick={onLocked}>Unlock unlimited games</Button>}
        <Mascot mood={score / order.length >= 0.6 ? "happy" : "think"} size={110} />
        <p className="eyebrow">{sheet.title}</p>
        <h2>{score} / {outOfGames ? i : order.length}</h2>
        <p>Best combo 🔥 ×{best}. {score === order.length ? "A perfect sheet!" : "Words you missed are still waiting for their star."}</p>
        <Button size="lg" onClick={onExit}>Back to sheet</Button>
      </div>
    );
  const word = order[i];
  return (
    <div className={`sheet-quiz ${flash ?? ""}`}>
      <header className="hud">
        <button className="icon-btn" onClick={onExit} aria-label="Exit">✕</button>
        <div className="hud-center">
          <div className="progress">{order.map((_, j) => <span key={j} className={`pip ${j < i ? "done" : j === i ? "now" : ""}`} />)}</div>
          <span className="practice-label">{sheet.title} · quiz</span>
        </div>
        <span className={`combo ${combo >= 2 ? "hot" : ""}`} key={combo}>🔥 ×{combo}</span>
      </header>
      <div className="card quiz-card pop" key={i}>
        <WordGame
          word={word}
          kind={games[i] as GameKind}
          onResult={(ok) => {
            setFlash(ok ? "ok" : "bad");
            setTimeout(() => setFlash(null), 400);
            if (ok) {
              setScore((s) => s + 1);
              setCombo((c) => {
                setBest((b) => Math.max(b, c + 1));
                return c + 1;
              });
              onDone(word.id);
            } else setCombo(0);
            setI(i + 1);
          }}
        />
      </div>
    </div>
  );
}

export function SheetView({ sheet, profile, onBack, onWordDone, wordsLeft = null, onLocked }: { sheet: Sheet; profile: Profile; onBack: () => void; onWordDone: (id: string) => void; wordsLeft?: number | null; onLocked?: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [quiz, setQuiz] = useState(false);
  const done = sheet.words.filter((w) => profile.words[w.id]).length;
  if (quiz) return <SheetQuiz sheet={sheet} onExit={() => setQuiz(false)} onDone={onWordDone} wordsLeft={wordsLeft} onLocked={onLocked} />;
  return (
    <div className="study">
      <button className="icon-btn back" onClick={onBack} aria-label="Back">←</button>
      <header className="study-head card pop">
        <span className="sheet-icon big">{sheet.icon}</span>
        <div>
          <p className="eyebrow">Vocabulary sheet</p>
          <h2>{sheet.title}</h2>
        </div>
        <Ring frac={done / sheet.words.length} label={`${done}/${sheet.words.length}`} />
        <p className="tiny study-blurb">Tap a word to learn it and play a quick game. Each word you clear earns a star.</p>
      </header>
      <div className="center-row" style={{ margin: "16px 0" }}>
        <Button size="lg" onClick={() => (wordsLeft === 0 ? onLocked?.() : setQuiz(true))}>▶ Play the whole sheet</Button>
      </div>
      {wordsLeft !== null && <p className={`allowance ${wordsLeft === 0 ? "out" : ""}`}>{wordsLeft === 0 ? "No free word games left today · resets at midnight" : `${wordsLeft} free word game${wordsLeft === 1 ? "" : "s"} left today`}</p>}
      <div className="word-grid">
        {sheet.words.map((w, i) => (
          <button key={w.id} className={`word-tile ${profile.words[w.id] ? "done" : ""}`} style={{ animationDelay: `${i * 40}ms` }} onClick={() => { fx.select(); setOpen(i); }}>
            <b>{w.term}</b>
            <span className="tiny">{w.def.length > 60 ? w.def.slice(0, 58) + "…" : w.def}</span>
            <span className="word-tile-star">{profile.words[w.id] ? "★" : "☆"}</span>
          </button>
        ))}
      </div>
      {open !== null && (
        <WordModal
          key={sheet.words[open].id}
          word={sheet.words[open]}
          profile={profile}
          onClose={() => setOpen(null)}
          onDone={onWordDone}
          locked={wordsLeft === 0}
          onLocked={onLocked}
          onNext={open + 1 < sheet.words.length ? () => setOpen(open + 1) : undefined}
        />
      )}
    </div>
  );
}

// ─────────────────────────── Lessons ───────────────────────────

export function lessonItem(lesson: Lesson, ex: number, salt = 0): Item {
  const e = lesson.examples[ex];
  let fallback: Item | null = null;
  for (let k = 0; k < 400; k++) {
    try {
      const it = buildItem(lesson.id, e.level, e.constructive, hashSeed("lesson", lesson.id, ex, salt, k));
      fallback ??= it;
      if (!e.tag || it.tags.includes(e.tag)) return it;
    } catch {
      /* try the next seed */
    }
  }
  return fallback!;
}

const OPS = { or: (a: number, b: number) => a | b, xor: (a: number, b: number) => a ^ b, and: (a: number, b: number) => a & b, diff: (a: number, b: number) => a & ~b } as const;
const OP_TEXT = {
  or: "Combine (OR): every line from both panels survives.",
  xor: "Exclusive (XOR): gold lines are in both panels, so they cancel out.",
  and: "Common (AND): only the gold lines, found in both, survive.",
  diff: "Subtract: start with panel 1, erase anything panel 2 has.",
};

/** Interactive overlay explainer: two panels slide together; tap a rule to see what survives. */
function OverlayDemo() {
  const a = 0b000110011001, b = 0b001001010101;
  const [op, setOp] = useState<keyof typeof OPS>("xor");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 5200);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="overlay-demo-big">
      <div className="stack-stage" key={`${op}-${tick}`}>
        <div className="stack-a"><XLines a={a} b={b} mask={a} size={96} /></div>
        <div className="stack-b"><XLines a={a} b={b} mask={b} size={96} /></div>
        <div className="stack-eq">=</div>
        <div className="stack-c"><XLines a={a} b={b} mask={OPS[op](a, b) & 0xfff} size={96} /></div>
      </div>
      <div className="xray-legend">
        <span><i className="only-a" />only in panel 1</span>
        <span><i className="only-b" />only in panel 2</span>
        <span><i className="both" />in both</span>
      </div>
      <div className="seg op-picker">
        {(Object.keys(OPS) as (keyof typeof OPS)[]).map((k) => (
          <button key={k} className={op === k ? "on" : ""} onClick={() => { setOp(k); fx.tick(); }}>{k === "diff" ? "MINUS" : k.toUpperCase()}</button>
        ))}
      </div>
      <p className="xray-rule">{OP_TEXT[op]}</p>
    </div>
  );
}

type Outcome = { correct: boolean; hints: number };

export function LessonPlayer({ lesson, profile, onBack, onComplete }: { lesson: Lesson; profile: Profile; onBack: () => void; onComplete: (stars: number) => void }) {
  const [step, setStep] = useState(0);
  const [hints, setHints] = useState(0);
  const [result, setResult] = useState<Outcome | null>(null);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [burst, setBurst] = useState(0);
  const [term, setTerm] = useState<Word | null>(null);
  const items = useMemo(() => lesson.examples.map((_, i) => lessonItem(lesson, i)), [lesson]);
  const solved = useMemo(() => lessonItem(lesson, 0, 99), [lesson]);
  const total = 2 + lesson.examples.length;
  const exIdx = step - 2;
  const stage = stageOf(profile.xp);

  const next = () => {
    fx.whoosh();
    setResult(null);
    setHints(0);
    setStep(step + 1);
  };

  if (step >= total) {
    const stars = outcomes.filter((o) => o.correct).length;
    return (
      <div className="practice-end">
        <Confetti fire={stars >= 2 ? 1 : 0} />
        <Mascot mood={stars >= 2 ? "happy" : "think"} size={120} stage={stage} hue={profile.hue} />
        <p className="eyebrow">Lesson complete</p>
        <h2>{lesson.title}</h2>
        <div className="big-stars"><Stars n={stars} /></div>
        <p>{stars === 3 ? "Perfect! You've got this puzzle type nailed." : stars > 0 ? "Great progress. Replay any time to earn the missing stars." : "Every attempt teaches the pattern. Give it another go!"}</p>
        <Button size="lg" onClick={() => onComplete(stars)}>Collect rewards</Button>
      </div>
    );
  }

  return (
    <div className="lesson">
      <header className="hud">
        <button className="icon-btn" onClick={onBack} aria-label="Exit">✕</button>
        <div className="hud-center">
          <div className="progress">{Array.from({ length: total }, (_, j) => <span key={j} className={`pip ${j < step ? "done" : j === step ? "now" : ""}`} />)}</div>
          <span className="practice-label">{lesson.icon} {lesson.title}</span>
        </div>
        <span className="score-chip">★ {outcomes.filter((o) => o.correct).length}</span>
      </header>

      {step === 0 && (
        <div className="card lesson-card-body pop">
          <div className="lesson-hero">
            <span className={`lesson-icon big g-${lesson.domain}`}>{lesson.icon}</span>
            <div>
              <p className="eyebrow">{DOMAIN_INFO[lesson.domain].name}</p>
              <h2>{lesson.title}</h2>
              <p className="tiny">{lesson.tagline}</p>
            </div>
          </div>
          {lesson.explain.map((p, i) => <p key={i} className="lesson-p" style={{ animationDelay: `${i * 120}ms` }}>{p}</p>)}
          {lesson.id === "lines" ? (
            <OverlayDemo />
          ) : lesson.id === "speed" ? null : (
            <div className="solved-example">
              <p className="eyebrow">A solved example, X-rayed</p>
              <XRay item={solved} hue={profile.hue} />
            </div>
          )}
          <div className="term-chips">
            {lesson.terms.map((id) => {
              const w = ALL_WORDS.find((x) => x.id === id);
              return w ? <button key={id} className="term-chip" onClick={() => setTerm(w)}>{w.term}</button> : null;
            })}
          </div>
          {term && (
            <div className="term-pop pop" onClick={() => setTerm(null)}>
              <b>{term.term}</b> {term.def}
            </div>
          )}
          <div className="center-row"><Button size="lg" onClick={next}>How to solve it →</Button></div>
        </div>
      )}

      {step === 1 && (
        <div className="card lesson-card-body pop">
          <h2>How to solve it</h2>
          <ol className="strategy">
            {lesson.strategy.map((s, i) => (
              <li key={i} style={{ animationDelay: `${i * 220}ms` }}><span className="num">{i + 1}</span>{s}</li>
            ))}
          </ol>
          <div className="pip-tip">
            <Mascot mood="happy" size={56} stage={stage} hue={profile.hue} />
            <p>Three examples next, from easy to hard. Stuck? Tap <b>Hint</b>: hints are free in lessons.</p>
          </div>
          <div className="center-row"><Button size="lg" onClick={next}>Try example 1 →</Button></div>
        </div>
      )}

      {exIdx >= 0 && exIdx < items.length && (
        <>
          <div className="example-head">
            <span className="chip">Example {exIdx + 1} of 3</span>
            <b>{lesson.examples[exIdx].title}</b>
            {!result && (
              <button className="hint-btn" disabled={hints >= lesson.examples[exIdx].hints.length} onClick={() => { setHints(hints + 1); fx.select(); }}>
                💡 Hint {hints < lesson.examples[exIdx].hints.length ? `(${lesson.examples[exIdx].hints.length - hints} left)` : ""}
              </button>
            )}
          </div>
          {!result && hints > 0 && (
            <div className="hint-bubbles">
              {lesson.examples[exIdx].hints.slice(0, hints).map((h, i) => (
                <div key={i} className="hint-bubble pop"><Mascot mood="think" size={34} stage={stage} hue={profile.hue} /><span>{h}</span></div>
              ))}
            </div>
          )}
          {!result ? (
            <div className="item-card" key={items[exIdx].id}>
              <ItemPlayer
                item={items[exIdx]}
                hue={profile.hue}
                practice
                onDone={(r) => {
                  const o = { correct: r.correct, hints };
                  setResult(o);
                  setOutcomes([...outcomes, o]);
                  if (r.correct) {
                    fx.success();
                    setBurst((b) => b + 1);
                  } else fx.miss();
                }}
              />
            </div>
          ) : (
            <div className={`feedback card pop ${result.correct ? "good" : "bad"}`}>
              <Confetti fire={burst} />
              <Mascot mood={result.correct ? "happy" : "think"} size={84} stage={stage} hue={profile.hue} />
              <h2>{result.correct ? (result.hints === 0 ? "Brilliant, no hints needed!" : "Nailed it!") : "Let's X-ray it"}</h2>
              <XRay item={items[exIdx]} hue={profile.hue} />
              <Button size="lg" onClick={next}>{exIdx + 1 < items.length ? `Example ${exIdx + 2} →` : "Finish lesson"}</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
