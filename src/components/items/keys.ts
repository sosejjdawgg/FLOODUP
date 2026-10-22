import { useEffect, useRef } from "react";

/** Enter / Space locks in the current answer when it is ready. */
export function useLockKey(lock: () => void, ready: boolean) {
  const ref = useRef(lock);
  ref.current = lock;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!ready) return;
      if (e.key === "Enter" || (e.key === " " && !(e.target instanceof HTMLButtonElement))) {
        e.preventDefault();
        ref.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ready]);
}
