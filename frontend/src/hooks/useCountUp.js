import { useEffect, useRef, useState } from "react";

// Counts a metric up when it changes, but never on first paint: the first
// value a visitor sees is the real one, so a screenshot taken a moment after
// load cannot show a half-finished number that disagrees with the API.
export function useCountUp(target, { duration = 800, enabled = true } = {}) {
  const [value, setValue] = useState(target);
  const frame = useRef(null);
  const previous = useRef(target);
  const first = useRef(true);

  useEffect(() => {
    if (target === null || target === undefined || Number.isNaN(target)) {
      setValue(target);
      return undefined;
    }
    const changed = previous.current !== target;
    previous.current = target;
    if (first.current) {
      first.current = false;
      setValue(target);
      return undefined;
    }
    if (!enabled || !changed) {
      setValue(target);
      return undefined;
    }
    const from = typeof value === "number" ? value : 0;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(from + (target - from) * eased);
      if (progress < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration, enabled]);

  return value;
}
