import { useState } from "react";
import { lessonFor } from "../content/lessons";
import type { RawResponse } from "../engine/session";
import type { Item, Observation } from "../engine/types";
import { fx } from "../fx/feedback";
import { answerIndex, answerText, useDev } from "./dev";
import { MatrixItem, LinesItem } from "./items/MatrixItem";
import { SequenceItem } from "./items/SequenceItem";
import { WeightsItem } from "./items/WeightsItem";
import { RotationItem, OrientItem } from "./items/SpatialItems";
import { SpanItem, SpeedItem } from "./items/MemorySpeedItems";
import { useTrace } from "./useTrace";

/** "?" button: explains the puzzle format (never the answer), so instructions are always clear. */
function HowItWorks({ item }: { item: Item }) {
  const [open, setOpen] = useState(false);
  const lesson = lessonFor(item.kind);
  return (
    <>
      <button className="info-btn" onClick={() => { setOpen(true); fx.tick(); }} aria-label="How this puzzle works">?</button>
      {open && (
        <div className="modal-scrim" onClick={() => setOpen(false)}>
          <div className="modal how-modal pop" onClick={(e) => e.stopPropagation()}>
            <span className="lesson-icon big">{lesson.icon}</span>
            <h3>{lesson.title}</h3>
            <p>{lesson.summary}</p>
            <p className="tiny">Full lesson with worked examples in the Study Hall.</p>
            <button className="btn btn-primary btn-sm" onClick={() => setOpen(false)}><span className="btn-face">Got it</span></button>
          </div>
        </div>
      )}
    </>
  );
}

/** Mount with key={item.id} so each item gets a fresh process trace. */
export function ItemPlayer({ item, hue, onDone, practice, debug }: { item: Item; hue: number; onDone: (r: RawResponse) => void; practice?: boolean; debug?: string }) {
  const trace = useTrace();
  const dev = useDev();
  const submit = (correct: boolean, extra?: { skipped?: boolean; observations?: Observation[] }) => {
    if (extra?.skipped) trace.log("skip");
    onDone(trace.finish(correct && !extra?.skipped, extra));
  };
  const common = { trace, submit, hue, practice };
  const reveal = dev.enabled && dev.revealAnswers;
  const idx = reveal ? answerIndex(item) : null;
  let body: React.ReactNode;
  switch (item.kind) {
    case "matrix":
      body = <MatrixItem item={item} {...common} />;
      break;
    case "lines":
      body = <LinesItem item={item} {...common} />;
      break;
    case "sequence":
      body = <SequenceItem item={item} {...common} />;
      break;
    case "weights":
      body = <WeightsItem item={item} {...common} />;
      break;
    case "rotation":
      body = <RotationItem item={item} {...common} />;
      break;
    case "orient":
      body = <OrientItem item={item} {...common} />;
      break;
    case "span":
      body = <SpanItem item={item} {...common} />;
      break;
    case "speed":
      body = <SpeedItem item={item} {...common} />;
      break;
  }
  return (
    <div className="item-player" data-reveal={idx ?? undefined}>
      <HowItWorks item={item} />
      {reveal && <div className="dev-answer">🔑 {answerText(item)}</div>}
      {dev.enabled && dev.debugOverlay && (
        <div className="dev-debug">
          {item.kind} · L{item.level} · a {item.a.toFixed(2)} · b {item.b.toFixed(2)} · c {item.c.toFixed(2)}{item.constructive ? " · build" : ""}
          <br />
          {item.tags.join(" ")}
          {debug && <><br />{debug}</>}
        </div>
      )}
      {body}
    </div>
  );
}
