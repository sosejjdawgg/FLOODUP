import { useEffect, useState } from "react";
import { fx } from "../../fx/feedback";
import { ActionBar, Prompt } from "../ui";
import { hoverHandlers, type ItemProps } from "./common";
import { useLockKey } from "./keys";

export function SequenceItem({ item, trace, submit }: ItemProps<"sequence">) {
  const p = item.payload;
  const [choice, setChoice] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const value = item.constructive ? (typed === "" || typed === "-" ? null : Number(typed)) : choice !== null ? p.options[choice] : null;
  const ready = value !== null;

  const lock = () => {
    if (!ready) return;
    fx.lock();
    trace.log("lock", String(value));
    submit(value === p.answer);
  };
  useLockKey(lock, ready);

  const press = (k: string) => {
    if (k === "⌫") {
      if (!typed) return;
      setTyped(typed.slice(0, -1));
      trace.log("erase", undefined, { revision: true });
      fx.remove();
      return;
    }
    if (k === "±") {
      setTyped(typed.startsWith("-") ? typed.slice(1) : "-" + typed);
      trace.log("sign", undefined, { step: true });
      fx.tick();
      return;
    }
    if (typed.replace("-", "").length >= 5) return;
    setTyped(typed + k);
    trace.log("digit", k, { step: true });
    fx.tick();
  };

  useEffect(() => {
    if (!item.constructive) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("⌫");
      else if (e.key === "-") press("±");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="item item-sequence">
      <Prompt title="What comes next?" sub={item.constructive ? "Type the next number." : "Choose the number that continues the series."} />
      <div className="seq-row">
        {p.terms.map((t, i) => (
          <div key={i} className="seq-bubble" style={{ animationDelay: `${i * 90}ms` }}>
            {t}
          </div>
        ))}
        <div className={`seq-bubble missing ${ready ? "filled" : ""}`} style={{ animationDelay: `${p.terms.length * 90}ms` }}>
          {value ?? (item.constructive && typed ? typed : "?")}
        </div>
      </div>
      {item.constructive ? (
        <div className="numpad">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "±", "0", "⌫"].map((k) => (
            <button key={k} className={`num-key ${k === "⌫" || k === "±" ? "fn" : ""}`} onClick={() => press(k)}>
              {k}
            </button>
          ))}
        </div>
      ) : (
        <div className="options options-4">
          {p.options.map((o, i) => (
            <button
              key={i}
              className={`option num-option ${choice === i ? "selected" : ""}`}
              onClick={() => {
                if (choice === i) return;
                trace.log("select", String(o), { revision: choice !== null, step: true });
                setChoice(i);
                fx.select();
              }}
              {...hoverHandlers(trace, `opt${i}`)}
              style={{ animationDelay: `${500 + i * 60}ms` }}
            >
              {o}
            </button>
          ))}
        </div>
      )}
      <ActionBar ready={ready} onLock={lock} onSkip={() => submit(false, { skipped: true })} />
    </div>
  );
}
