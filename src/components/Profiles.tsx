// Player slots: pick, create (name + colour) or delete one of three profiles.

import { useEffect, useState } from "react";
import { levelOf, stageOf, STAGES } from "../engine/progress";
import { SLOTS, type Profile } from "../engine/storage";
import { fx } from "../fx/feedback";
import { Confetti, Mascot } from "./Hud";
import { Logo } from "./Screens";
import { Button } from "./ui";

const HUES = [235, 330, 165, 28, 270, 195];
const NAME_BITS = [["Nova", "Pixel", "Echo", "Luna", "Bolt", "Mochi", "Zephyr", "Kiwi", "Orbit", "Sage"], ["", "", "", "Star", "Byte", "Spark", "Fox", "Wave"]];
const randomName = () => NAME_BITS[0][Math.floor(Math.random() * NAME_BITS[0].length)] + NAME_BITS[1][Math.floor(Math.random() * NAME_BITS[1].length)];

function CreatePlayer({ onCreate, onCancel, canCancel }: { onCreate: (name: string, hue: number) => void; onCancel: () => void; canCancel: boolean }) {
  const [name, setName] = useState("");
  const [hue, setHue] = useState(HUES[Math.floor(Math.random() * HUES.length)]);
  const valid = name.trim().length >= 1;
  return (
    <div className="create-player card pop">
      <Mascot stage={0} hue={hue} size={110} mood="wow" say={valid ? `Hi ${name.trim()}!` : "Who's this?"} />
      <h2>New player</h2>
      <div className="name-field">
        <input autoFocus maxLength={14} value={name} placeholder="Your name" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && valid) onCreate(name.trim(), hue); }} />
        <button className="dice" onClick={() => { setName(randomName()); fx.tick(); }} aria-label="Random name">🎲</button>
      </div>
      <p className="tiny">Pick your egg's colour</p>
      <div className="hue-picker">
        {HUES.map((h) => (
          <button key={h} className={`hue ${hue === h ? "on" : ""}`} style={{ background: `hsl(${h} 85% 66%)` }} onClick={() => { setHue(h); fx.tick(); }} aria-label={`Colour ${h}`} />
        ))}
      </div>
      <div className="modal-actions">
        {canCancel && <Button variant="secondary" onClick={onCancel}>Back</Button>}
        <Button disabled={!valid} onClick={() => onCreate(name.trim(), hue)}>Hatch my egg 🥚</Button>
      </div>
    </div>
  );
}

export function ProfilePicker({ profiles, active, onPick, onCreate, onDelete, onBack, graduate = false }: { profiles: (Profile | null)[]; active: number | null; onPick: (i: number) => void; onCreate: (slot: number, name: string, hue: number) => void; onDelete: (i: number) => void; onBack?: () => void; graduate?: boolean }) {
  const [creating, setCreating] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState<number | null>(null);
  const [burst, setBurst] = useState(0);

  if (creating !== null)
    return (
      <div className="profiles">
        <CreatePlayer
          canCancel
          onCancel={() => setCreating(null)}
          onCreate={(name, hue) => {
            fx.fanfare();
            setBurst((b) => b + 1);
            onCreate(creating, name, hue);
            setCreating(null);
          }}
        />
      </div>
    );

  return (
    <div className="profiles">
      <Confetti fire={burst} />
      {onBack && <button className="icon-btn back" onClick={onBack} aria-label="Back">←</button>}
      <div className="profiles-head">
        <Logo />
        <h2>Who's playing?</h2>
        <p className="tiny">Understand your capabilities. Grow with purpose.<br />Three student slots, each with their own Pip, scores and studies.</p>
      </div>
      <div className="slots">
        {Array.from({ length: SLOTS }, (_, i) => {
          const p = profiles[i];
          if (!p)
            return (
              <button key={i} className="slot-card empty" style={{ animationDelay: `${i * 80}ms` }} onClick={() => { fx.select(); setCreating(i); }}>
                <span className="plus">+</span>
                <b>New player</b>
                <span className="tiny">Slot {i + 1}</span>
              </button>
            );
          const st = stageOf(p.xp);
          return (
            <div key={i} className={`slot-card ${active === i ? "active" : ""}`} style={{ animationDelay: `${i * 80}ms` }}>
              <button className="slot-main" onClick={() => { if (!editing) { fx.select(); onPick(i); } }}>
                <Mascot stage={st} hue={p.hue} size={92} mood={active === i ? "happy" : "idle"} />
                <b>{p.name}{graduate && <span className="grad-badge"> 🎓</span>}</b>
                <span className="tiny">Lv {levelOf(p.xp)} · {STAGES[st].name}</span>
                <span className="tiny">{p.stats.tests} test{p.stats.tests === 1 ? "" : "s"} · {Object.keys(p.words).length} words</span>
              </button>
              {editing && <button className="slot-delete" onClick={() => setConfirmDel(i)} aria-label={`Delete ${p.name}`}>🗑</button>}
            </div>
          );
        })}
      </div>
      {profiles.some(Boolean) && (
        <button className="skip-link center" onClick={() => setEditing(!editing)}>{editing ? "Done" : "Manage players"}</button>
      )}
      {confirmDel !== null && profiles[confirmDel] && (
        <div className="modal-scrim" onClick={() => setConfirmDel(null)}>
          <div className="modal pop" onClick={(e) => e.stopPropagation()}>
            <Mascot mood="wow" size={80} stage={stageOf(profiles[confirmDel]!.xp)} hue={profiles[confirmDel]!.hue} />
            <h3>Delete {profiles[confirmDel]!.name}?</h3>
            <p>Their Pip, scores and study progress will be gone for good.</p>
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setConfirmDel(null)}>Keep</Button>
              <Button variant="danger" onClick={() => { onDelete(confirmDel); setConfirmDel(null); setEditing(false); }}>Delete</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Full-screen evolution celebration. */
export function Evolution({ from, to, hue, name, onDone }: { from: number; to: number; hue: number; name: string; onDone: () => void }) {
  const [phase, setPhase] = useState<"charge" | "reveal">("charge");
  useEffect(() => {
    const t = setTimeout(() => {
      setPhase("reveal");
      fx.fanfare();
    }, 1900);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="evolution">
      <Confetti fire={phase === "reveal" ? 1 : 0} />
      <div className={`evo-stage ${phase}`}>
        <div className="evo-rays" />
        <div className="evo-avatar old"><Mascot stage={from} hue={hue} size={170} mood="wow" /></div>
        <div className="evo-avatar new"><Mascot stage={to} hue={hue} size={170} mood="happy" /></div>
        <div className="evo-flash" />
      </div>
      {phase === "charge" ? (
        <p className="evo-text">What? {name}'s {STAGES[from].name} is evolving!</p>
      ) : (
        <div className="evo-done pop">
          <p className="eyebrow">Evolution complete</p>
          <h2>{STAGES[to].name}!</h2>
          <p>{STAGES[to].blurb}</p>
          <Button size="lg" onClick={onDone}>Awesome!</Button>
        </div>
      )}
    </div>
  );
}
