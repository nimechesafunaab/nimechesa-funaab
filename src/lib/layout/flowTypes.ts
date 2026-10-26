import { pipeLength } from "@/lib/solvers/flowTypes";
import type { FlowTypesSystem } from "@/types/flowTypes";

// Drawing geometry for the Reynolds apparatus, in screen pixels. The pipe is long and thin, so
// the radial scale is stretched (sr > sx) and the drawing says by how much.

// Dye colours, in injector order: crimson ink, blue ink, fluorescein green, permanganate violet…
export const DYE_COLOURS = ["#c2185b", "#1f4fbf", "#0f8a5f", "#6a1b9a", "#e65100", "#00838f", "#5d4037", "#283593"];
export const DYE_LINE = "#202020"; // a released line of dye (a timeline)

export interface Apparatus {
  width: number;
  height: number;
  x0: number; // pipe inlet
  x1: number; // pipe outlet
  axis: number; // pipe axis
  sx: number; // px per metre along the pipe
  sr: number; // px per metre across it
  stretch: number; // sr / sx
  tank: { x: number; y: number; w: number; h: number }; // head tank (or plenum, for a gas)
}

export function apparatus(width: number, height: number, sys: FlowTypesSystem, k = 1): Apparatus {
  const L = pipeLength(sys);
  const Dmax = Math.max(...sys.sections.flatMap((s) => [s.dIn, s.dOut]));
  const tankW = Math.min(Math.max(0.11 * width, 64 * k), 150);
  const x0 = tankW + 34 * k; // room for the bell-mouth
  const x1 = width - Math.min(Math.max(0.13 * width, 80 * k), 170);
  const sx = (x1 - x0) / L;
  const sr = Math.min(0.26 * height, 0.6 * (x1 - x0)) / Dmax;
  const axis = height * 0.56;
  const tankH = Math.min(height * 0.62, Dmax * sr * 2.6);
  return {
    width,
    height,
    x0,
    x1,
    axis,
    sx,
    sr,
    stretch: sr / sx,
    tank: { x: 10 * k, y: axis - tankH * 0.72, w: tankW - 10 * k, h: tankH },
  };
}

export const toPx = (a: Apparatus, x: number, y: number): [number, number] => [a.x0 + x * a.sx, a.axis - y * a.sr];
export const fromPx = (a: Apparatus, px: number, py: number): [number, number] => [(px - a.x0) / a.sx, (a.axis - py) / a.sr];

/** Wall outline of the pipe as [x, D] corners, with vertical steps at sudden changes. */
export function wallProfile(sys: FlowTypesSystem): [number, number][] {
  const pts: [number, number][] = [];
  let x = 0;
  for (const s of sys.sections) {
    pts.push([x, s.dIn], [x + s.length, s.dOut]);
    x += s.length;
  }
  return pts;
}

/** Stations where velocity profiles are drawn: four, spread along the pipe. */
export function profileStations(sys: FlowTypesSystem) {
  const L = pipeLength(sys);
  return [0.12, 0.37, 0.62, 0.87].map((f) => f * L);
}
