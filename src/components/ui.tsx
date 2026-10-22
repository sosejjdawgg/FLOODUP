import type { ButtonHTMLAttributes, ReactNode } from "react";
import { fx } from "../fx/feedback";

type Variant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  variant = "primary", size = "md", children, onClick, className, sound = true, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; sound?: boolean; children: ReactNode }) {
  return (
    <button
      {...rest}
      className={`btn btn-${variant} btn-${size} ${className ?? ""}`}
      onClick={(e) => {
        if (sound) fx.tap();
        onClick?.(e);
      }}
    >
      <span className="btn-face">{children}</span>
    </button>
  );
}

export function ActionBar({
  ready, onLock, onSkip, label = "Lock in", hint,
}: { ready: boolean; onLock: () => void; onSkip?: () => void; label?: string; hint?: string }) {
  return (
    <div className="action-bar">
      {onSkip ? (
        <button className="skip-link" onClick={onSkip}>
          Skip
        </button>
      ) : (
        <span />
      )}
      <div className="action-hint">{hint}</div>
      <Button size="lg" disabled={!ready} onClick={onLock} sound={false} className={ready ? "ready" : ""}>
        {label} <span className="btn-key">A</span>
      </Button>
    </div>
  );
}

export function Prompt({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="prompt">
      <h2>{title}</h2>
      {sub && <p>{sub}</p>}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="toggle-row">
      <span>{label}</span>
      <button
        role="switch"
        aria-checked={on}
        className={`toggle ${on ? "on" : ""}`}
        onClick={() => {
          fx.tick();
          onChange(!on);
        }}
      >
        <span className="knob" />
      </button>
    </label>
  );
}
