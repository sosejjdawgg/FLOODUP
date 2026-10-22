import { useMemo, useState } from "react";
import { ALL_WORDS, type Word } from "../../content/vocab";
import { fx } from "../../fx/feedback";
import { CellView, LinesCell, WeightGlyph } from "../Glyphs";
import { Polycube } from "../Polycube";
import { XLines } from "./XRay";

export type GameKind = "meaning" | "truefalse" | "blank" | "unscramble";
export const GAME_NAMES: Record<GameKind, string> = { meaning: "Pick the meaning", truefalse: "True or false?", blank: "Fill the blank", unscramble: "Unscramble" };

const shuffle = <T,>(xs: T[]) => xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const others = (w: Word, n: number) => shuffle(ALL_WORDS.filter((x) => x.id !== w.id)).slice(0, n);

export function gameFor(word: Word, round: number): GameKind {
  const letters = word.term.replace(/[^a-z]/gi, "").length;
  const order: GameKind[] = ["meaning", "blank", "unscramble", "truefalse"];
  const start = [...word.id].reduce((s, c) => s + c.charCodeAt(0), 0) % order.length;
  let g = order[(start + round) % order.length];
  if (g === "unscramble" && (letters > 11 || letters < 3)) g = "meaning";
  return g;
}

/** Small illustrations for words that benefit from a picture. */
export function WordVisual({ k }: { k?: string }) {
  switch (k) {
    case "pattern":
    case "row":
      return (
        <div className="wv row-demo">
          {[1, 2, 3].map((n) => <CellView key={n} cell={{ shape: "triangle", count: n, rot: 0, tone: 0, size: 1 }} size={46} />)}
        </div>
      );
    case "column":
      return (
        <div className="wv col-demo">
          {[0, 1, 2].map((t) => <CellView key={t} cell={{ shape: "square", count: 1, rot: 0, tone: t, size: 1 }} size={40} />)}
        </div>
      );
    case "matrix":
      return (
        <div className="wv mini-matrix">
          {Array.from({ length: 9 }, (_, i) => (i === 8 ? <span key={i} className="q">?</span> : <CellView key={i} cell={{ shape: (["circle", "square", "triangle"] as const)[(i + Math.floor(i / 3)) % 3], count: 1, rot: 0, tone: 0, size: 1 }} size={28} />))}
        </div>
      );
    case "construct":
      return <div className="wv construct-demo"><CellView cell={{ shape: "star", count: 1, rot: 0, tone: 0, size: 1 }} size={40} /><span>→</span><div className="drop-box"><CellView cell={{ shape: "star", count: 1, rot: 0, tone: 0, size: 2 }} size={40} /></div></div>;
    case "progression":
      return <div className="wv row-demo">{[0, 1, 2].map((s) => <CellView key={s} cell={{ shape: "circle", count: 1, rot: 0, tone: 0, size: s }} size={46} />)}</div>;
    case "distribution":
      return (
        <div className="wv mini-matrix">
          {Array.from({ length: 9 }, (_, i) => <CellView key={i} cell={{ shape: (["circle", "square", "triangle"] as const)[(i % 3 + Math.floor(i / 3)) % 3], count: 1, rot: 0, tone: 1, size: 1 }} size={28} />)}
        </div>
      );
    case "rotation":
    case "clockwise":
      return <div className="wv row-demo">{[0, 2, 4].map((r) => <CellView key={r} cell={{ shape: "arrow", count: 1, rot: r, tone: 0, size: 1 }} size={46} />)}</div>;
    case "quarter":
      return <div className="wv row-demo spin-demo"><CellView cell={{ shape: "flag", count: 1, rot: 0, tone: 0, size: 1 }} size={52} /></div>;
    case "fill":
      return <div className="wv row-demo">{[0, 1, 2].map((t) => <CellView key={t} cell={{ shape: "hexagon", count: 1, rot: 0, tone: t, size: 1 }} size={46} />)}</div>;
    case "segment":
      return <div className="wv"><LinesCell mask={0b1} size={60} /></div>;
    case "overlay":
    case "or":
    case "xor":
    case "and": {
      const a = 0b000100011001, b = 0b001000010101;
      const res = k === "and" ? a & b : k === "xor" ? a ^ b : a | b;
      return (
        <div className="wv overlay-demo">
          <XLines a={a} b={b} mask={a} size={52} /><span>+</span><XLines a={a} b={b} mask={b} size={52} /><span>=</span><XLines a={a} b={b} mask={res} size={52} />
        </div>
      );
    }
    case "arithmetic":
    case "gap":
      return <div className="wv num-demo"><span>2</span><i>+3</i><span>5</span><i>+3</i><span>8</span><i>+3</i><span>11</span></div>;
    case "geometric":
      return <div className="wv num-demo"><span>3</span><i>×2</i><span>6</span><i>×2</i><span>12</span><i>×2</i><span>24</span></div>;
    case "balance":
      return <div className="wv balance-demo"><WeightGlyph kind="gem" size={32} /><span>=</span><WeightGlyph kind="orb" size={32} /><WeightGlyph kind="orb" size={32} /></div>;
    case "mirror":
      return (
        <div className="wv row-demo">
          <Polycube cubes={[[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 1, 0], [0, 0, 1]]} rot={[1, 0, 0, 0, 1, 0, 0, 0, 1]} size={70} hue={230} />
          <span className="mirror-line" />
          <Polycube cubes={[[0, 0, 0], [-1, 0, 0], [-2, 0, 0], [-2, 1, 0], [0, 0, 1]]} rot={[1, 0, 0, 0, 1, 0, 0, 0, 1]} size={70} hue={330} />
        </div>
      );
    case "polycube":
      return <div className="wv spin-demo"><Polycube cubes={[[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1], [2, 1, 1]]} rot={[1, 0, 0, 0, 1, 0, 0, 0, 1]} size={80} hue={200} /></div>;
    case "reverse":
      return <div className="wv num-demo"><span>1</span><span>2</span><span>3</span><i>→</i><span>3</span><span>2</span><span>1</span></div>;
    case "range":
      return <div className="wv range-demo"><div className="range-bar"><span className="ci" /><span className="mark" /></div><small>108 · 115 · 122</small></div>;
    default:
      return null;
  }
}

function Choices({ options, correct, onResult }: { options: string[]; correct: string; onResult: (ok: boolean) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="choices">
      {options.map((o) => (
        <button
          key={o}
          disabled={picked !== null}
          className={`choice ${picked === o ? (o === correct ? "right" : "wrong") : ""} ${picked !== null && o === correct ? "right" : ""}`}
          onClick={() => {
            setPicked(o);
            const ok = o === correct;
            if (ok) fx.success();
            else fx.miss();
            setTimeout(() => onResult(ok), ok ? 700 : 1300);
          }}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function Unscramble({ word, onResult }: { word: Word; onResult: (ok: boolean) => void }) {
  const target = word.term.toUpperCase();
  const slots = [...target].map((ch, i) => ({ ch, i, fixed: !/[A-Z]/.test(ch) }));
  const tiles = useMemo(() => {
    const letters = slots.filter((s) => !s.fixed).map((s, k) => ({ id: k, ch: s.ch }));
    let sh = shuffle(letters);
    if (sh.map((t) => t.ch).join("") === letters.map((t) => t.ch).join("") && letters.length > 1) sh = [...sh.slice(1), sh[0]];
    return sh;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word.id]);
  const [placed, setPlaced] = useState<number[]>([]); // tile ids in order
  const [shake, setShake] = useState(false);
  const open = slots.filter((s) => !s.fixed).length;

  const place = (id: number) => {
    if (placed.includes(id) || placed.length >= open) return;
    const next = [...placed, id];
    setPlaced(next);
    fx.tick();
    if (next.length === open) {
      const guess = next.map((t) => tiles.find((x) => x.id === t)!.ch).join("");
      const want = slots.filter((s) => !s.fixed).map((s) => s.ch).join("");
      if (guess === want) {
        fx.success();
        setTimeout(() => onResult(true), 650);
      } else {
        fx.miss();
        setShake(true);
        setTimeout(() => {
          setShake(false);
          setPlaced([]);
        }, 650);
      }
    }
  };

  let k = 0;
  return (
    <div className="unscramble">
      <div className={`letter-slots ${shake ? "shake" : ""}`}>
        {slots.map((s) => {
          if (s.fixed) return <span key={s.i} className="slot gap">{s.ch === " " ? "" : s.ch}</span>;
          const tileId = placed[k++];
          const tile = tiles.find((t) => t.id === tileId);
          return (
            <button key={s.i} className={`slot ${tile ? "filled" : ""}`} onClick={() => tile && setPlaced(placed.filter((p) => p !== tileId))}>
              {tile?.ch}
            </button>
          );
        })}
      </div>
      <div className="tiles">
        {tiles.map((t) => (
          <button key={t.id} className={`tile ${placed.includes(t.id) ? "used" : ""}`} onClick={() => place(t.id)}>
            {t.ch}
          </button>
        ))}
      </div>
      <p className="game-hint">{word.def}</p>
    </div>
  );
}

/** One minigame round for a word. Calls onResult(true) when solved. */
export function WordGame({ word, kind, onResult }: { word: Word; kind: GameKind; onResult: (ok: boolean) => void }) {
  const setup = useMemo(() => {
    const distract = others(word, 2);
    if (kind === "meaning") return { q: `What does “${word.term}” mean?`, options: shuffle([word.def, ...distract.map((d) => d.def)]), correct: word.def };
    if (kind === "truefalse") {
      const truth = Math.random() < 0.5;
      return { q: `“${word.term}” means: ${truth ? word.def : distract[0].def}`, options: ["True", "False"], correct: truth ? "True" : "False" };
    }
    if (kind === "blank") {
      const re = new RegExp(word.term.replace(/[-\s]/g, "[-\\s]"), "i");
      return { q: word.sentence.replace(re, "_____"), options: shuffle([word.term, ...distract.map((d) => d.term)]), correct: word.term };
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word.id, kind]);
  return (
    <div className="word-game" key={`${word.id}-${kind}`}>
      <span className="game-tag">{GAME_NAMES[kind]}</span>
      {kind === "unscramble" ? (
        <Unscramble word={word} onResult={onResult} />
      ) : (
        <>
          <p className={`game-q ${kind === "meaning" ? "big" : ""}`}>{setup!.q}</p>
          <Choices options={setup!.options} correct={setup!.correct} onResult={onResult} />
        </>
      )}
    </div>
  );
}
