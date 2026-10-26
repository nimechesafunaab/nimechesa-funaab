// Drawing helpers shared by the beam view, its diagrams and the 3D view.

/** Horizontal mapping from beam x (m) to pixels. The beam view and every diagram use it, so they line up. */
export function xScale(width: number, L: number, k = 1) {
  const left = 72 * k;
  const right = 44 * k;
  const span = Math.max(width - left - right, 10);
  return {
    left,
    span,
    sx: (x: number) => left + (x / L) * span,
    toX: (px: number) => ((px - left) / span) * L,
  };
}

/** Drag snapping step: a round number giving about 80 steps along the beam. */
export const snapStep = (L: number) => [0.05, 0.1, 0.25, 0.5, 1].find((s) => s >= L / 80) ?? 1;

export function snapX(x: number, L: number) {
  const step = snapStep(L);
  return Math.min(Math.max(Math.round(x / step) * step, 0), L);
}

/** "Nice" tick spacing giving roughly `count` intervals. */
export function niceStep(range: number, count = 6) {
  const raw = range / count;
  const e = 10 ** Math.floor(Math.log10(raw));
  const f = raw / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e;
}
