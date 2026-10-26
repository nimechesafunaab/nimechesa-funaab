import { niceStep } from "./beam";

// Contour lines of a sampled field (streamlines ψ = const, equipotentials φ = const) by
// marching squares, joined into polylines so they can be drawn and labelled.

export interface Grid {
  nx: number;
  ny: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  values: Float64Array; // values[j·nx + i] at x0 + i·dx, y0 + j·dy
}

export function sampleGrid(f: (x: number, y: number) => number, w: { x0: number; x1: number; y0: number; y1: number }, nx: number, ny: number): Grid {
  const values = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) values[j * nx + i] = f(w.x0 + (i / (nx - 1)) * (w.x1 - w.x0), w.y0 + (j / (ny - 1)) * (w.y1 - w.y0));
  return { nx, ny, ...w, values };
}

/** About `count` round-numbered levels between the 4th and 96th percentiles (singular points ignored). */
export function niceLevels(values: Float64Array, count = 16): { levels: number[]; step: number } {
  const finite = Array.from(values).filter(Number.isFinite).sort((a, b) => a - b);
  if (finite.length < 2) return { levels: [], step: 0 };
  const [lo, hi] = [finite[Math.floor(0.04 * (finite.length - 1))], finite[Math.ceil(0.96 * (finite.length - 1))]];
  if (!(hi - lo > 1e-12 * Math.max(1, Math.abs(hi)))) return { levels: [], step: 0 };
  const step = niceStep(hi - lo, count);
  const levels: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9 * step; v += step) levels.push(Math.abs(v) < 1e-9 * step ? 0 : v);
  return { levels, step };
}

type P = [number, number];

/**
 * Polylines where the field equals `level`. A cell whose values differ by more than `maxJump`
 * straddles a branch cut (the angle θ in a source's ψ or a vortex's φ) and is skipped.
 */
export function contourLines(g: Grid, level: number, maxJump = Infinity): P[][] {
  const { nx, ny, values } = g;
  const [dx, dy] = [(g.x1 - g.x0) / (nx - 1), (g.y1 - g.y0) / (ny - 1)];
  const v = (i: number, j: number) => values[j * nx + i];
  // Edge ids: horizontal edge from (i, j) to (i + 1, j) is 2k, vertical edge from (i, j) to (i, j + 1) is 2k + 1, k = j·nx + i.
  const point = new Map<number, P>();
  const at = (id: number): P => {
    let p = point.get(id);
    if (!p) {
      const k = id >> 1;
      const [i, j] = [k % nx, Math.floor(k / nx)];
      const [a, b] = id & 1 ? [v(i, j), v(i, j + 1)] : [v(i, j), v(i + 1, j)];
      const f = (level - a) / (b - a);
      p = id & 1 ? [g.x0 + i * dx, g.y0 + (j + f) * dy] : [g.x0 + (i + f) * dx, g.y0 + j * dy];
      point.set(id, p);
    }
    return p;
  };
  const segments: [number, number][] = [];
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const [a, b, c, d] = [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)];
      if (!(Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d))) continue;
      if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > maxJump) continue;
      const k = j * nx + i;
      const [bottom, right, top, left] = [2 * k, 2 * (k + 1) + 1, 2 * (k + nx), 2 * k + 1];
      const idx = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
      const centreAbove = (a + b + c + d) / 4 > level;
      switch (idx) {
        case 1:
        case 14:
          segments.push([left, bottom]);
          break;
        case 2:
        case 13:
          segments.push([bottom, right]);
          break;
        case 3:
        case 12:
          segments.push([left, right]);
          break;
        case 4:
        case 11:
          segments.push([right, top]);
          break;
        case 6:
        case 9:
          segments.push([bottom, top]);
          break;
        case 7:
        case 8:
          segments.push([left, top]);
          break;
        case 5: // saddle: a and c above
          if (centreAbove) segments.push([left, top], [bottom, right]);
          else segments.push([left, bottom], [right, top]);
          break;
        case 10: // saddle: b and d above
          if (centreAbove) segments.push([left, bottom], [right, top]);
          else segments.push([left, top], [bottom, right]);
          break;
      }
    }
  }

  // Join segments that share an edge point into polylines.
  const byEdge = new Map<number, number[]>();
  segments.forEach(([p, q], s) => {
    for (const e of [p, q]) {
      const list = byEdge.get(e);
      if (list) list.push(s);
      else byEdge.set(e, [s]);
    }
  });
  const used = new Uint8Array(segments.length);
  const lines: P[][] = [];
  const walk = (from: number, edge: number, ids: number[]) => {
    let [s, e] = [from, edge];
    for (;;) {
      const next = byEdge.get(e)?.find((n) => n !== s && !used[n]);
      if (next === undefined) return;
      used[next] = 1;
      const [p, q] = segments[next];
      e = p === e ? q : p;
      ids.push(e);
      s = next;
    }
  };
  for (let s = 0; s < segments.length; s++) {
    if (used[s]) continue;
    used[s] = 1;
    const [p, q] = segments[s];
    const forward = [q];
    walk(s, q, forward);
    const backward: number[] = [];
    walk(s, p, backward);
    lines.push([...backward.reverse(), p, ...forward].map(at));
  }
  return lines;
}
