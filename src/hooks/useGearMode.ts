"use client";

import { useSyncExternalStore } from "react";

export type GearMode = "canvas" | "static";

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void) {
  const mq = matchMedia(REDUCED);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

let affordable: boolean | undefined;

/** One-off device check: not a data-saver or very low-end device, and WebGL2 without a software-rendering caveat. */
function canAfford3D() {
  if (affordable !== undefined) return affordable;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const lowEnd = (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) < 4 || nav.connection?.saveData === true;
  let gl: WebGL2RenderingContext | null = null;
  if (!lowEnd) {
    gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  affordable = !lowEnd && gl !== null;
  return affordable;
}

const noSubscribe = () => () => {};

/** Live 3D gear or the static still. The server and first paint always get the still. */
export function useGearMode(): GearMode {
  const reduced = useSyncExternalStore(subscribeReduced, () => matchMedia(REDUCED).matches, () => true);
  const capable = useSyncExternalStore(noSubscribe, canAfford3D, () => false);
  return !reduced && capable ? "canvas" : "static";
}
