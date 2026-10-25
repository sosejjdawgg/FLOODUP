import { useEffect, useMemo, useRef, useState } from "react";
import { LESSONS } from "./content/lessons";
import { ALL_WORDS, SHEETS } from "./content/vocab";
import { practiceSet, scores } from "./engine/profile";
import { STAGES, XP, stageOf } from "./engine/progress";
import { freshSeed, hashSeed } from "./engine/rng";
import { simulateSession, type Session } from "./engine/session";
import { dayKey, load, longTerm, newProfile, save, today, wipe, type DayLog, type Profile, type Store } from "./engine/storage";
import { logToday, recentStudy } from "./engine/activity";
import { StudyNudge } from "./components/StudyNudge";
import { Paywall } from "./components/Paywall";
import { consume, gate, type UsageKind } from "./engine/access";
import { styleFor, styleVars } from "./engine/style";
import type { Item, ItemKind } from "./engine/types";
import { configureFeedback, fx } from "./fx/feedback";
import { DevContext } from "./components/dev";
import { DevMenu } from "./components/DevMenu";
import { ItemPlayer } from "./components/ItemPlayer";
import { Results } from "./components/Results";
import { Evolution, ProfilePicker } from "./components/Profiles";
import { Home, Intro, Practice, Pulse, PulseResult, Settings } from "./components/Screens";
import { TestRunner } from "./components/TestRunner";
import { ScrollCue } from "./components/ScrollCue";
import { LessonPlayer, SheetView, StudyHall } from "./components/learn/Learn";
import { buildItem } from "./engine/bank";

const VERSION = `v${__APP_VERSION__} · build ${__APP_BUILD__}`;
const DEV_TAPS = 5;

type Screen =
  | { name: "home" }
  | { name: "profiles" }
  | { name: "intro"; mode: "standard" | "quick"; seed: number }
  | { name: "test"; mode: "standard" | "quick"; seed: number }
  | { name: "results"; session: Session }
  | { name: "practice"; items: Item[]; hue: number; back: Screen }
  | { name: "pulse" }
  | { name: "pulse-run"; seed: number; prior: number; save: boolean }
  | { name: "pulse-result"; session: Session }
  | { name: "learn" }
  | { name: "sheet"; id: string }
  | { name: "lesson"; id: string; back: Screen }
  | { name: "playground"; kind: ItemKind; level: number; build: boolean; n: number };

export default function App() {
  const [store, setStore] = useState<Store>(load);
  const [screen, setScreen] = useState<Screen>(() => ({ name: load().active === null ? "profiles" : "home" }));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [lastSession, setLastSession] = useState<Session | null>(null);
  const [evolve, setEvolve] = useState<{ from: number; to: number } | null>(null);
  const [nudge, setNudge] = useState(false);
  const [paywall, setPaywall] = useState<{ reason: UsageKind | null } | null>(null);
  const taps = useRef({ n: 0, t: 0 });
  const scroller = useRef<HTMLDivElement>(null);

  const profile: Profile | null = store.active !== null ? store.profiles[store.active] : null;

  useEffect(() => save(store), [store]);
  useEffect(() => configureFeedback(store.settings), [store.settings]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1600);
    return () => clearTimeout(t);
  }, [toast]);

  const style = useMemo(() => {
    if (screen.name === "intro" || screen.name === "test") return styleFor(screen.seed);
    if (screen.name === "results" || screen.name === "pulse-result") return screen.session.style;
    if (screen.name === "pulse-run") return styleFor(screen.seed);
    if (lastSession) return lastSession.style;
    return styleFor(hashSeed("home", today(), profile?.id ?? ""));
  }, [screen, lastSession, profile?.id]);

  useEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(styleVars(style))) root.style.setProperty(k, v);
    root.dataset.material = style.material;
    root.dataset.pattern = style.pattern;
    root.dataset.motion = store.settings.reducedMotion ? "reduced" : "full";
  }, [style, store.settings.reducedMotion]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [screen.name]);

  // Losing the active player (deleted or wiped) always lands on the slot picker.
  useEffect(() => {
    if (store.active === null || !store.profiles[store.active]) {
      if (screen.name !== "profiles") setScreen({ name: "profiles" });
    }
  }, [store.active, store.profiles, screen.name]);

  // ── Profile helpers ──
  const updateProfile = (fn: (p: Profile) => Profile) =>
    setStore((st) => {
      if (st.active === null || !st.profiles[st.active]) return st;
      const profiles = st.profiles.slice();
      profiles[st.active] = fn(profiles[st.active]!);
      return { ...st, profiles };
    });

  /** Awards XP and triggers the evolution scene when Pip crosses a stage. */
  const reward = (xp: number, fn: (p: Profile) => Profile = (p) => p, log?: Partial<DayLog>) => {
    if (!profile) return;
    const before = stageOf(profile.xp);
    const after = stageOf(Math.max(0, profile.xp + xp));
    const study = !!log && ((log.words ?? 0) > 0 || (log.lessons ?? 0) > 0);
    updateProfile((p) => {
      const next = { ...fn(p), xp: Math.max(0, p.xp + xp) };
      return log ? logToday(next, { ...log, xp: Math.max(0, xp), studyXp: study ? Math.max(0, xp) : 0 }) : next;
    });
    if (after > before) setTimeout(() => setEvolve({ from: before, to: after }), 400);
  };

  // ── Free plan ──
  const premium = store.pass.active;
  const gateOf = (k: UsageKind) => gate(k, store.usage, premium);
  const use = (k: UsageKind) => {
    if (!premium) setStore((st) => ({ ...st, usage: consume(k, st.usage) }));
  };
  /** Runs `fn` if the allowance has room, otherwise opens the paywall. */
  const guarded = (k: UsageKind, fn: () => void) => {
    if (gateOf(k).ok) fn();
    else {
      fx.select();
      setPaywall({ reason: k });
    }
  };

  const finishTest = (s: Session) => {
    if (s.mode === "standard" || s.mode === "quick") use(s.mode === "standard" ? "full" : "quick");
    const sc = scores(s);
    reward(s.mode === "quick" ? XP.quickTest : XP.fullTest, (p) => ({
      ...p,
      snapshots: [...p.snapshots, { date: today(), mode: s.mode, iq: sc.iq, ciLow: sc.ciLow, ciHigh: sc.ciHigh }],
      stats: { ...p.stats, tests: p.stats.tests + 1 },
    }), { tests: 1 });
    setLastSession(s);
    setScreen({ name: "results", session: s });
  };

  const startPractice = (from: Screen) => {
    if (!lastSession) return;
    if (!gateOf("practice").ok) return setPaywall({ reason: "practice" });
    use("practice");
    setScreen({ name: "practice", items: practiceSet(lastSession, freshSeed()), hue: lastSession.style.hue, back: from });
  };

  const startTest = (mode: "standard" | "quick") => {
    if (!gateOf(mode === "standard" ? "full" : "quick").ok) return setPaywall({ reason: mode === "standard" ? "full" : "quick" });
    const seed = freshSeed();
    setScreen(store.dev.enabled && store.dev.skipIntro ? { name: "test", mode, seed } : { name: "intro", mode, seed });
  };

  const startPulse = () => {
    if (!profile) return;
    const replay = profile.pulses.some((p) => p.date === today());
    if (replay && !gateOf("pulseReplay").ok) return setPaywall({ reason: "pulseReplay" });
    const lt = longTerm(profile);
    setScreen({ name: "pulse-run", seed: freshSeed(), prior: lt?.theta ?? 0, save: !replay });
  };

  const openLesson = (id: string, back: Screen) => guarded("lesson", () => setScreen({ name: "lesson", id, back }));

  const onVersionTap = () => {
    if (store.dev.enabled) {
      setDevOpen(true);
      return;
    }
    const now = Date.now();
    const t = taps.current;
    t.n = now - t.t < 1200 ? t.n + 1 : 1;
    t.t = now;
    fx.tick();
    if (t.n >= DEV_TAPS) {
      t.n = 0;
      setStore((st) => ({ ...st, dev: { ...st.dev, enabled: true } }));
      setToast("🛠 Developer mode unlocked");
      fx.fanfare();
      setDevOpen(true);
    } else if (t.n >= 2) setToast(`${DEV_TAPS - t.n} more tap${DEV_TAPS - t.n === 1 ? "" : "s"}…`);
  };

  const devActions = {
    setDev: (dev: Store["dev"]) => setStore((st) => ({ ...st, dev })),
    addXp: (n: number) => reward(n),
    setStage: (s: number) => profile && reward(STAGES[s].min - profile.xp),
    fakePulses: (days: number) =>
      updateProfile((p) => {
        const pulses = [...p.pulses];
        for (let i = 0; i < days; i++) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const key = dayKey(d);
          if (!pulses.some((x) => x.date === key)) pulses.push({ date: key, theta: 0.6 + Math.sin(i) * 0.3, se: 0.55, correct: 3, total: 5 });
        }
        return { ...p, pulses: pulses.sort((a, b) => a.date.localeCompare(b.date)) };
      }),
    fakeStudy: (days: number) =>
      updateProfile((p) => {
        let next = p;
        for (let i = 0; i < days; i++) {
          if (i % 4 === 3) continue;
          const d = new Date();
          d.setDate(d.getDate() - i);
          const words = 1 + (i % 3), lessons = i % 2;
          const studyXp = words * 8 + lessons * 50;
          const tests = i % 5 === 0 ? 1 : 0;
          next = logToday(next, { words, lessons, tests, xp: studyXp + tests * 120, studyXp }, dayKey(d));
        }
        return next;
      }),
    setPass: (active: boolean) => setStore((st) => ({ ...st, pass: active ? { active, since: today(), code: "DEV" } : { active: false } })),
    resetUsage: () => setStore((st) => ({ ...st, usage: {} })),
    useUp: () => setStore((st) => ({ ...st, usage: { full: [Date.now()], quick: [Date.now()], lesson: [1, 2, 3].map(() => Date.now()), word: Array.from({ length: 20 }, () => Date.now()), practice: [Date.now()] } })),
    clearActivity: () => updateProfile((p) => ({ ...p, activity: {} })),
    clearTodayPulse: () => updateProfile((p) => ({ ...p, pulses: p.pulses.filter((x) => x.date !== today()) })),
    completeVocab: () => reward(0, (p) => ({ ...p, words: Object.fromEntries(ALL_WORDS.map((w) => [w.id, Math.max(1, p.words[w.id] ?? 0)])) })),
    completeLessons: () => reward(0, (p) => ({ ...p, lessons: Object.fromEntries(LESSONS.map((l) => [l.id, 3])) })),
    resetLearning: () => updateProfile((p) => ({ ...p, words: {}, lessons: {} })),
    simulate: (theta: number, mode: "standard" | "quick") => {
      const s = simulateSession(mode, theta, freshSeed());
      setLastSession(s);
      setDevOpen(false);
      setScreen({ name: "results", session: s });
    },
    startTest: (mode: "standard" | "quick" | "pulse") => {
      setDevOpen(false);
      if (mode === "pulse") startPulse();
      else setScreen({ name: "test", mode, seed: freshSeed() });
    },
    playground: (kind: ItemKind, level: number, build: boolean) => {
      setDevOpen(false);
      setScreen({ name: "playground", kind, level, build, n: 0 });
    },
    wipe: () => {
      wipe();
      setStore(load());
      setDevOpen(false);
      setScreen({ name: "profiles" });
    },
  };

  let body: React.ReactNode;
  if (!profile && screen.name !== "profiles") body = null;
  else
    switch (screen.name) {
      case "profiles":
        body = (
          <ProfilePicker
            profiles={store.profiles}
            active={store.active}
            graduate={premium}
            onBack={profile ? () => setScreen({ name: "home" }) : undefined}
            onPick={(i) => {
              setStore((st) => ({ ...st, active: i }));
              setLastSession(null);
              setScreen({ name: "home" });
            }}
            onCreate={(slot, name, hue) => {
              setStore((st) => {
                const profiles = st.profiles.slice();
                profiles[slot] = newProfile(name, hue);
                return { ...st, profiles, active: slot };
              });
              setLastSession(null);
              setTimeout(() => setScreen({ name: "home" }), 900);
            }}
            onDelete={(i) =>
              setStore((st) => {
                const profiles = st.profiles.slice();
                profiles[i] = null;
                return { ...st, profiles, active: st.active === i ? null : st.active };
              })
            }
          />
        );
        break;
      case "home":
        body = (
          <Home
            profile={profile!}
            onStart={(mode) => (mode === "standard" && gateOf("full").ok && !recentStudy(profile!) ? setNudge(true) : startTest(mode))}
            onPulse={() => setScreen({ name: "pulse" })}
            onSettings={() => setSettingsOpen(true)}
            hasPractice={!!lastSession}
            onPractice={() => startPractice({ name: "home" })}
            onProfiles={() => setScreen({ name: "profiles" })}
            onLearn={() => setScreen({ name: "learn" })}
            onLesson={(id) => openLesson(id, { name: "home" })}
            version={VERSION}
            onVersionTap={onVersionTap}
            premium={premium}
            gates={{ full: gateOf("full"), quick: gateOf("quick"), practice: gateOf("practice"), lesson: gateOf("lesson") }}
            onPass={() => setPaywall({ reason: null })}
          />
        );
        break;
      case "intro":
        body = <Intro style={style} mode={screen.mode} onBack={() => setScreen({ name: "home" })} onGo={() => setScreen({ name: "test", mode: screen.mode, seed: screen.seed })} />;
        break;
      case "test":
        body = <TestRunner key={screen.seed} mode={screen.mode} seed={screen.seed} onFinish={finishTest} onQuit={() => setScreen({ name: "home" })} stage={stageOf(profile!.xp)} hue={profile!.hue} />;
        break;
      case "results":
        body = (
          <Results
            session={screen.session}
            apiKey={store.settings.apiKey}
            onHome={() => setScreen({ name: "home" })}
            onRetake={() => startTest(screen.session.mode === "quick" ? "quick" : "standard")}
            onPractice={() => startPractice(screen)}
            onOpenSettings={() => setSettingsOpen(true)}
            stage={stageOf(profile!.xp)}
            hue={profile!.hue}
          />
        );
        break;
      case "practice":
        body = (
          <Practice
            items={screen.items}
            hue={screen.hue}
            onExit={() => setScreen(screen.back)}
            onCorrect={() => reward(XP.practiceCorrect, (p) => ({ ...p, stats: { ...p.stats, practiceCorrect: p.stats.practiceCorrect + 1 } }), { practice: 1 })}
          />
        );
        break;
      case "pulse":
        body = <Pulse profile={profile!} onBack={() => setScreen({ name: "home" })} onRun={startPulse} />;
        break;
      case "pulse-run":
        body = (
          <TestRunner
            key={screen.seed}
            mode="pulse"
            seed={screen.seed}
            priorMean={screen.prior}
            priorSd={1}
            stage={stageOf(profile!.xp)}
            hue={profile!.hue}
            onQuit={() => setScreen({ name: "pulse" })}
            onFinish={(s) => {
              const est = s.trajectory[s.trajectory.length - 1];
              const entry = { date: today(), theta: est.theta, se: est.se, correct: s.results.filter((r) => r.correct).length, total: s.results.length };
              if (screen.save) reward(XP.pulse, (p) => ({ ...p, pulses: [...p.pulses, entry] }), { pulses: 1 });
              setScreen({ name: "pulse-result", session: s });
            }}
          />
        );
        break;
      case "pulse-result":
        body = <PulseResult session={screen.session} onDone={() => setScreen({ name: "pulse" })} />;
        break;
      case "learn":
        body = (
          <StudyHall
            profile={profile!}
            onBack={() => setScreen({ name: "home" })}
            onSheet={(id) => setScreen({ name: "sheet", id })}
            onLesson={(id) => openLesson(id, { name: "learn" })}
          />
        );
        break;
      case "sheet":
        body = (
          <SheetView
            sheet={SHEETS.find((s) => s.id === screen.id)!}
            profile={profile!}
            onBack={() => setScreen({ name: "learn" })}
            wordsLeft={premium ? null : gateOf("word").left}
            onLocked={() => setPaywall({ reason: "word" })}
            onWordDone={(id) => {
              use("word");
              const first = !profile!.words[id];
              reward(first ? XP.wordFirst : XP.wordReplay, (p) => ({ ...p, words: { ...p.words, [id]: (p.words[id] ?? 0) + 1 }, stats: { ...p.stats, gamesPlayed: p.stats.gamesPlayed + 1 } }), { words: 1 });
            }}
          />
        );
        break;
      case "lesson": {
        const lesson = LESSONS.find((l) => l.id === screen.id)!;
        body = (
          <LessonPlayer
            key={lesson.id}
            lesson={lesson}
            profile={profile!}
            onBack={() => setScreen(screen.back)}
            onComplete={(stars) => {
              use("lesson");
              const prev = profile!.lessons[lesson.id];
              const gain = prev === undefined ? XP.lessonBase + stars * XP.lessonStar : Math.max(0, stars - prev) * XP.lessonStar + 5;
              reward(gain, (p) => ({ ...p, lessons: { ...p.lessons, [lesson.id]: Math.max(stars, p.lessons[lesson.id] ?? 0) } }), { lessons: 1 });
              setScreen(screen.back);
            }}
          />
        );
        break;
      }
      case "playground": {
        const item = buildItem(screen.kind, screen.level, screen.build, hashSeed("playground", screen.kind, screen.level, screen.build ? 1 : 0, screen.n));
        body = (
          <div className="runner">
            <header className="hud">
              <button className="icon-btn" onClick={() => setScreen({ name: "home" })} aria-label="Exit">✕</button>
              <div className="hud-center"><span className="practice-label">Playground · {screen.kind} · L{screen.level}{screen.build ? " · build" : ""}</span></div>
              <button className="icon-btn" onClick={() => setDevOpen(true)} aria-label="Dev menu">🛠</button>
            </header>
            <div className="item-card" key={`${item.id}-${screen.n}`}>
              <ItemPlayer item={item} hue={style.hue} practice onDone={(r) => { (r.correct ? fx.success : fx.miss)(); setToast(r.correct ? "✓ Correct" : "✗ Incorrect"); setScreen({ ...screen, n: screen.n + 1 }); }} />
            </div>
          </div>
        );
        break;
      }
    }

  return (
    <DevContext.Provider value={store.dev}>
      <div className="app">
        <div className="bg-pattern" aria-hidden />
        <div className="bg-glow" aria-hidden />
        {/* The app scrolls inside its own fixed-size container, so embeds (itch.io, iOS iframes) can't clip it. */}
        <div className="scroller" ref={scroller}>
          <div className="screen" key={screen.name}>
            {body}
          </div>
        </div>
        <ScrollCue target={scroller} resetKey={screen.name} />
        {settingsOpen && (
          <Settings
            store={store}
            onChange={(settings) => setStore((st) => ({ ...st, settings }))}
            onClose={() => setSettingsOpen(false)}
            onPass={() => { setSettingsOpen(false); setPaywall({ reason: null }); }}
            onClear={() => {
              wipe();
              setStore(load());
              setSettingsOpen(false);
              setScreen({ name: "profiles" });
            }}
          />
        )}
        {devOpen && <DevMenu store={store} profile={profile} version={VERSION} actions={devActions} onClose={() => setDevOpen(false)} />}
        {store.dev.enabled && !devOpen && screen.name !== "home" && (
          <button className="dev-fab" onClick={() => setDevOpen(true)} aria-label="Developer menu">🛠</button>
        )}
        {nudge && profile && (
          <StudyNudge
            profile={profile}
            onClose={() => setNudge(false)}
            onLesson={(id) => { setNudge(false); openLesson(id, { name: "home" }); }}
            onStudyHall={() => { setNudge(false); setScreen({ name: "learn" }); }}
            onStart={() => { setNudge(false); startTest("standard"); }}
          />
        )}
        {paywall && (
          <Paywall
            reason={paywall.reason}
            gate={paywall.reason ? gateOf(paywall.reason) : undefined}
            stage={profile ? stageOf(profile.xp) : 1}
            hue={profile?.hue}
            onClose={() => setPaywall(null)}
            onUnlock={(code) => setStore((st) => ({ ...st, pass: { active: true, since: today(), code } }))}
          />
        )}
        {evolve && profile && <Evolution from={evolve.from} to={evolve.to} hue={profile.hue} name={profile.name} onDone={() => setEvolve(null)} />}
        {toast && <div className="toast pop">{toast}</div>}
      </div>
    </DevContext.Provider>
  );
}
