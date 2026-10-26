"use client";

import { useEffect, useEffectEvent } from "react";

/** Calls onFrame(dtSeconds) on every animation frame while the component is mounted. */
export function useAnimationLoop(onFrame: (dt: number) => void) {
  const frame = useEffectEvent(onFrame);
  useEffect(() => {
    let id = 0;
    let last = performance.now();
    const loop = (now: number) => {
      frame((now - last) / 1000);
      last = now;
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
}
