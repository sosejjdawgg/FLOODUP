import { useEffect, useState, type RefObject } from "react";
import { fx } from "../fx/feedback";

/**
 * Touch-friendly scroll helpers for the app's own scroll container:
 * a bouncing "more below" pill, a back-to-top button and a slim progress rail.
 */
export function ScrollCue({ target, resetKey }: { target: RefObject<HTMLElement | null>; resetKey: string }) {
  const [state, setState] = useState({ more: false, top: false, frac: 0, scrollable: false });

  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollHeight - el.clientHeight;
      setState({
        scrollable: max > 40,
        more: max - el.scrollTop > 80,
        top: el.scrollTop > 500,
        frac: max > 0 ? el.scrollTop / max : 0,
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    const mo = new MutationObserver(update);
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
      mo.disconnect();
    };
  }, [target, resetKey]);

  const by = (dir: 1 | -1) => {
    const el = target.current;
    if (!el) return;
    fx.tick();
    el.scrollBy({ top: dir * el.clientHeight * 0.7, behavior: "smooth" });
  };

  if (!state.scrollable) return null;
  return (
    <>
      <div className="scroll-rail" aria-hidden>
        <span style={{ top: `${state.frac * 100}%` }} />
      </div>
      {state.more && (
        <button className="scroll-more" onClick={() => by(1)} aria-label="Scroll down">
          <span className="chev">⌄</span>
          Swipe up for more
        </button>
      )}
      {state.top && (
        <button
          className="scroll-top"
          onClick={() => {
            fx.tick();
            target.current?.scrollTo({ top: 0, behavior: "smooth" });
          }}
          aria-label="Back to top"
        >
          ▲
        </button>
      )}
    </>
  );
}
