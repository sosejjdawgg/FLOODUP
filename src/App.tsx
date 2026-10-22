import { useEffect, useMemo, useState } from "react";
import { practiceSet, scores } from "./engine/profile";
import { freshSeed, hashSeed } from "./engine/rng";
import type { Session } from "./engine/session";
import { load, longTerm, save, today, type Store } from "./engine/storage";
import { styleFor, styleVars } from "./engine/style";
import type { Item } from "./engine/types";
import { configureFeedback } from "./fx/feedback";
import { Results } from "./components/Results";
import { Home, Intro, Practice, Pulse, PulseResult, Settings } from "./components/Screens";
import { TestRunner } from "./components/TestRunner";
import { DevGallery, DemoResults } from "./components/DevGallery";

const devParams = import.meta.env.DEV ? new URLSearchParams(location.search) : null;

type Screen =
  | { name: "home" }
  | { name: "intro"; mode: "standard" | "quick"; seed: number }
  | { name: "test"; mode: "standard" | "quick"; seed: number }
  | { name: "results"; session: Session }
  | { name: "practice"; items: Item[]; hue: number; back: Screen }
  | { name: "pulse" }
  | { name: "pulse-run"; seed: number; prior: number; save: boolean }
  | { name: "pulse-result"; session: Session };

export default function App() {
  const [store, setStore] = useState<Store>(load);
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lastSession, setLastSession] = useState<Session | null>(null);

  useEffect(() => save(store), [store]);
  useEffect(() => configureFeedback(store.settings), [store.settings]);

  const style = useMemo(() => {
    if (screen.name === "intro" || screen.name === "test") return styleFor(screen.seed);
    if (screen.name === "results" || screen.name === "pulse-result") return screen.session.style;
    if (screen.name === "pulse-run") return styleFor(screen.seed);
    if (lastSession) return lastSession.style;
    return styleFor(hashSeed("home", today()));
  }, [screen, lastSession]);

  useEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(styleVars(style))) root.style.setProperty(k, v);
    root.dataset.material = style.material;
    root.dataset.pattern = style.pattern;
    root.dataset.motion = store.settings.reducedMotion ? "reduced" : "full";
  }, [style, store.settings.reducedMotion]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen.name]);

  const finishTest = (s: Session) => {
    const sc = scores(s);
    setStore((st) => ({ ...st, snapshots: [...st.snapshots, { date: today(), mode: s.mode, iq: sc.iq, ciLow: sc.ciLow, ciHigh: sc.ciHigh }] }));
    setLastSession(s);
    setScreen({ name: "results", session: s });
  };

  const startPractice = (from: Screen) => {
    if (!lastSession) return;
    setScreen({ name: "practice", items: practiceSet(lastSession, freshSeed()), hue: lastSession.style.hue, back: from });
  };

  let body: React.ReactNode;
  if (devParams?.has("gallery")) return <div className="app"><div className="screen"><DevGallery params={devParams} /></div></div>;
  if (devParams?.get("demo") === "results") return <div className="app"><div className="bg-glow" /><div className="screen"><DemoResults /></div></div>;
  switch (screen.name) {
    case "home":
      body = (
        <Home
          store={store}
          onStart={(mode) => setScreen({ name: "intro", mode, seed: freshSeed() })}
          onPulse={() => setScreen({ name: "pulse" })}
          onSettings={() => setSettingsOpen(true)}
          hasPractice={!!lastSession}
          onPractice={() => startPractice({ name: "home" })}
        />
      );
      break;
    case "intro":
      body = <Intro style={style} mode={screen.mode} onBack={() => setScreen({ name: "home" })} onGo={() => setScreen({ name: "test", mode: screen.mode, seed: screen.seed })} />;
      break;
    case "test":
      body = <TestRunner key={screen.seed} mode={screen.mode} seed={screen.seed} onFinish={finishTest} onQuit={() => setScreen({ name: "home" })} />;
      break;
    case "results":
      body = (
        <Results
          session={screen.session}
          apiKey={store.settings.apiKey}
          onHome={() => setScreen({ name: "home" })}
          onRetake={() => setScreen({ name: "intro", mode: screen.session.mode === "quick" ? "quick" : "standard", seed: freshSeed() })}
          onPractice={() => startPractice(screen)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      );
      break;
    case "practice":
      body = <Practice items={screen.items} hue={screen.hue} onExit={() => setScreen(screen.back)} />;
      break;
    case "pulse":
      body = (
        <Pulse
          store={store}
          onBack={() => setScreen({ name: "home" })}
          onRun={() => {
            const lt = longTerm(store);
            const saveIt = !store.pulses.some((p) => p.date === today());
            setScreen({ name: "pulse-run", seed: freshSeed(), prior: lt?.theta ?? 0, save: saveIt });
          }}
        />
      );
      break;
    case "pulse-run":
      body = (
        <TestRunner
          key={screen.seed}
          mode="pulse"
          seed={screen.seed}
          priorMean={screen.prior}
          priorSd={1}
          onQuit={() => setScreen({ name: "pulse" })}
          onFinish={(s) => {
            if (screen.save) {
              const est = s.trajectory[s.trajectory.length - 1];
              setStore((st) => ({ ...st, pulses: [...st.pulses, { date: today(), theta: est.theta, se: est.se, correct: s.results.filter((r) => r.correct).length, total: s.results.length }] }));
            }
            setScreen({ name: "pulse-result", session: s });
          }}
        />
      );
      break;
    case "pulse-result":
      body = <PulseResult session={screen.session} onDone={() => setScreen({ name: "pulse" })} />;
      break;
  }

  return (
    <div className="app">
      <div className="bg-pattern" aria-hidden />
      <div className="bg-glow" aria-hidden />
      <div className="screen" key={screen.name}>
        {body}
      </div>
      {settingsOpen && (
        <Settings
          store={store}
          onChange={(settings) => setStore((st) => ({ ...st, settings }))}
          onClose={() => setSettingsOpen(false)}
          onClear={() => {
            localStorage.removeItem("aether-iq:v2");
            setStore(load());
            setSettingsOpen(false);
          }}
        />
      )}
    </div>
  );
}
