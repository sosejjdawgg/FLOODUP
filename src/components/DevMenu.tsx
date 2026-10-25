// Hidden developer menu: cheats, skips, jumps and data tools for testing.

import { useState } from "react";
import { STAGES } from "../engine/progress";
import type { DevSettings, Profile, Store } from "../engine/storage";
import type { ItemKind } from "../engine/types";
import { fx } from "../fx/feedback";
import { Button, Toggle } from "./ui";

export interface DevActions {
  setDev: (d: DevSettings) => void;
  addXp: (n: number) => void;
  setStage: (s: number) => void;
  fakePulses: (days: number) => void;
  clearTodayPulse: () => void;
  fakeStudy: (days: number) => void;
  clearActivity: () => void;
  setPass: (active: boolean) => void;
  resetUsage: () => void;
  useUp: () => void;
  completeVocab: () => void;
  completeLessons: () => void;
  resetLearning: () => void;
  simulate: (theta: number, mode: "standard" | "quick") => void;
  startTest: (mode: "standard" | "quick" | "pulse") => void;
  playground: (kind: ItemKind, level: number, build: boolean) => void;
  wipe: () => void;
}

const KINDS: ItemKind[] = ["matrix", "lines", "sequence", "weights", "rotation", "orient", "span", "speed"];

export function DevMenu({ store, profile, version, actions, onClose }: { store: Store; profile: Profile | null; version: string; actions: DevActions; onClose: () => void }) {
  const d = store.dev;
  const set = (patch: Partial<DevSettings>) => actions.setDev({ ...d, ...patch });
  const [theta, setTheta] = useState(1);
  const [kind, setKind] = useState<ItemKind>("lines");
  const [level, setLevel] = useState(5);
  const [build, setBuild] = useState(false);
  const [copied, setCopied] = useState(false);

  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal dev-menu pop" onClick={(e) => e.stopPropagation()}>
        <div className="dev-head">
          <span className="dev-badge">DEV</span>
          <h3>Developer menu</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <p className="tiny">{version} · testing tools only. Nothing here affects how real scores are computed.</p>

        <section>
          <h4>Cheats</h4>
          <Toggle label="Reveal answers on every item" on={d.revealAnswers} onChange={(v) => set({ revealAnswers: v })} />
          <Toggle label="Debug overlay (θ, b, level, tags)" on={d.debugOverlay} onChange={(v) => set({ debugOverlay: v })} />
          <Toggle label="No speed-round deadline" on={d.noDeadline} onChange={(v) => set({ noDeadline: v })} />
          <Toggle label="Skip intro slides" on={d.skipIntro} onChange={(v) => set({ skipIntro: v })} />
          <div className="dev-row">
            <span>Test length</span>
            <div className="seg">
              {[0, 3, 5, 10].map((n) => (
                <button key={n} className={d.testLength === n ? "on" : ""} onClick={() => set({ testLength: n })}>{n === 0 ? "Full" : n}</button>
              ))}
            </div>
          </div>
          <p className="tiny">During a test the dev bar adds ⚡ Solve, ✗ Fail, ⏭ Skip and ⏩ Finish.</p>
        </section>

        <section>
          <h4>Jump to</h4>
          <div className="dev-buttons">
            <Button size="sm" onClick={() => actions.startTest("standard")}>Full test</Button>
            <Button size="sm" onClick={() => actions.startTest("quick")}>Quick test</Button>
            <Button size="sm" onClick={() => actions.startTest("pulse")}>Pulse</Button>
          </div>
          <div className="dev-row">
            <span>Simulated results at IQ ≈ {Math.round(100 + 15 * theta)}</span>
          </div>
          <input type="range" min={-2.5} max={2.5} step={0.1} value={theta} onChange={(e) => setTheta(Number(e.target.value))} className="dev-slider" />
          <div className="dev-buttons">
            <Button size="sm" variant="secondary" onClick={() => actions.simulate(theta, "standard")}>Simulate full → results</Button>
            <Button size="sm" variant="secondary" onClick={() => actions.simulate(theta, "quick")}>Simulate quick</Button>
          </div>
          <div className="dev-row">
            <span>Item playground</span>
          </div>
          <div className="dev-kinds">
            {KINDS.map((k) => <button key={k} className={`mini-btn ${kind === k ? "on" : ""}`} onClick={() => setKind(k)}>{k}</button>)}
          </div>
          <div className="dev-row">
            <span>Level {level}</span>
            <input type="range" min={1} max={9} value={level} onChange={(e) => setLevel(Number(e.target.value))} className="dev-slider small" />
          </div>
          <Toggle label="Constructive (build) version" on={build} onChange={setBuild} />
          <Button size="sm" onClick={() => actions.playground(kind, level, build)}>Open playground ▶</Button>
        </section>

        <section>
          <h4>University Pass · {store.pass.active ? "ACTIVE" : "free plan"}</h4>
          <div className="dev-buttons">
            <Button size="sm" variant="secondary" onClick={() => actions.setPass(!store.pass.active)}>{store.pass.active ? "Revoke Pass" : "Grant Pass"}</Button>
            <Button size="sm" variant="secondary" onClick={actions.resetUsage}>Reset free allowances</Button>
            <Button size="sm" variant="secondary" onClick={actions.useUp}>Use up all allowances</Button>
          </div>
        </section>

        <section>
          <h4>Progress {profile ? `· ${profile.name} (${profile.xp} XP)` : ""}</h4>
          <div className="dev-buttons">
            <Button size="sm" variant="secondary" onClick={() => actions.addXp(50)}>+50 XP</Button>
            <Button size="sm" variant="secondary" onClick={() => actions.addXp(500)}>+500 XP</Button>
            <Button size="sm" variant="secondary" onClick={() => actions.addXp(-profile!.xp)} disabled={!profile}>Reset XP</Button>
          </div>
          <div className="dev-row"><span>Evolution stage</span></div>
          <div className="dev-kinds">
            {STAGES.map((s, i) => <button key={s.name} className="mini-btn" onClick={() => actions.setStage(i)}>{i}: {s.name}</button>)}
          </div>
          <div className="dev-buttons">
            <Button size="sm" variant="secondary" onClick={() => actions.fakePulses(7)}>Add 7-day pulse streak</Button>
            <Button size="sm" variant="secondary" onClick={actions.clearTodayPulse}>Clear today's pulse</Button>
            <Button size="sm" variant="secondary" onClick={() => actions.fakeStudy(21)}>Fake 3 weeks of training</Button>
            <Button size="sm" variant="secondary" onClick={actions.clearActivity}>Clear calendar (shows revise prompt)</Button>
            <Button size="sm" variant="secondary" onClick={actions.completeVocab}>Master all vocab</Button>
            <Button size="sm" variant="secondary" onClick={actions.completeLessons}>3★ all lessons</Button>
            <Button size="sm" variant="secondary" onClick={actions.resetLearning}>Reset learning</Button>
          </div>
        </section>

        <section>
          <h4>System</h4>
          <div className="dev-buttons">
            {(["tap", "select", "lock", "success", "miss", "fanfare", "clunk"] as const).map((k) => (
              <button key={k} className="mini-btn" onClick={() => fx[k]()}>♪ {k}</button>
            ))}
          </div>
          <div className="dev-buttons">
            <Button size="sm" variant="secondary" onClick={() => { void navigator.clipboard?.writeText(JSON.stringify(store, null, 2)); setCopied(true); }}>{copied ? "Copied ✓" : "Copy data JSON"}</Button>
            <Button size="sm" variant="danger" onClick={() => { if (confirm("Wipe ALL profiles and data on this device?")) actions.wipe(); }}>Wipe everything</Button>
            <Button size="sm" variant="secondary" onClick={() => { set({ enabled: false }); onClose(); }}>Disable dev mode</Button>
          </div>
        </section>
      </div>
    </div>
  );
}
