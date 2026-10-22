import type { RawResponse } from "../engine/session";
import type { Item, Observation } from "../engine/types";
import { MatrixItem, LinesItem } from "./items/MatrixItem";
import { SequenceItem } from "./items/SequenceItem";
import { WeightsItem } from "./items/WeightsItem";
import { RotationItem, OrientItem } from "./items/SpatialItems";
import { SpanItem, SpeedItem } from "./items/MemorySpeedItems";
import { useTrace } from "./useTrace";

/** Mount with key={item.id} so each item gets a fresh process trace. */
export function ItemPlayer({ item, hue, onDone, practice }: { item: Item; hue: number; onDone: (r: RawResponse) => void; practice?: boolean }) {
  const trace = useTrace();
  const submit = (correct: boolean, extra?: { skipped?: boolean; observations?: Observation[] }) => {
    if (extra?.skipped) trace.log("skip");
    onDone(trace.finish(correct && !extra?.skipped, extra));
  };
  const common = { trace, submit, hue, practice };
  switch (item.kind) {
    case "matrix":
      return <MatrixItem item={item} {...common} />;
    case "lines":
      return <LinesItem item={item} {...common} />;
    case "sequence":
      return <SequenceItem item={item} {...common} />;
    case "weights":
      return <WeightsItem item={item} {...common} />;
    case "rotation":
      return <RotationItem item={item} {...common} />;
    case "orient":
      return <OrientItem item={item} {...common} />;
    case "span":
      return <SpanItem item={item} {...common} />;
    case "speed":
      return <SpeedItem item={item} {...common} />;
  }
}
