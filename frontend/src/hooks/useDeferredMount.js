import { useEffect, useState } from "react";

// Lets the shell paint before a heavy child (the WebGL scene) is mounted, so the
// 3D chunk never blocks first contentful paint.
export function useDeferredMount(delay = 250) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const enable = () => {
      if (!cancelled) setReady(true);
    };
    const timer = setTimeout(() => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        window.requestIdleCallback(enable, { timeout: 1500 });
      } else {
        enable();
      }
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [delay]);
  return ready;
}
