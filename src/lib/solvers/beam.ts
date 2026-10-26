import { Matrix, solve } from "ml-matrix";
import type { BeamSystem, DistributedLoad, Id } from "@/types/beam";
import { sectionProps, type SectionProps } from "./section";

// Euler–Bernoulli beam with uniform EI, solved by the stiffness (finite-element) method so that
// determinate and indeterminate beams are handled the same way.
// Signs (see types/beam.ts): loads + down, applied moments + CCW; V = Σ upward forces left of the
// cut (+ turns a segment clockwise); M + sagging; v + up, θ + CCW.

export interface Reaction {
  supportId: Id;
  F: number; // N, + up
  M: number; // N·m, + CCW (zero unless the support is fixed)
}

export interface Extreme {
  x: number;
  value: number;
}

export interface BeamSolution {
  stable: true;
  section: SectionProps;
  EI: number;
  reactions: Reaction[];
  indeterminacy: number; // reaction components − 2 (0 = statically determinate)
  diagram: { x: number[]; V: number[]; M: number[] }; // x repeats where V or M jumps
  nodes: { x: number[]; v: number[]; theta: number[] }; // finite-element nodes (exact there)
  maxShear: Extreme; // largest |V|
  maxSagging: Extreme | null; // largest positive M
  maxHogging: Extreme | null; // most negative M
  maxDeflection: Extreme; // largest |v|
  sigmaMax: number; // Pa, |M|max · c / I
  safetyFactor: number; // σy / σmax
}

export type BeamResult = BeamSolution | { stable: false; message: string };

const MAX_ELEMENT = 1 / 80; // of the span
const SAMPLES = 240; // diagram points per span
const TIE = 1e-9; // relative difference treated as a tie when picking extremes

export function wAt(d: DistributedLoad, x: number) {
  return d.w1 + ((d.w2 - d.w1) * (x - d.x1)) / (d.x2 - d.x1);
}

/** Resultant W (N, + down) of a distributed load and the x of its centroid. */
export function resultant(d: DistributedLoad) {
  const W = ((d.w1 + d.w2) / 2) * (d.x2 - d.x1);
  const xBar = d.w1 + d.w2 === 0 ? (d.x1 + d.x2) / 2 : d.x1 + ((d.x2 - d.x1) * (d.w1 + 2 * d.w2)) / (3 * (d.w1 + d.w2));
  return { W, xBar };
}

/** The beam ends plus every point where support or loading changes, sorted. */
export function keyPoints(sys: BeamSystem): number[] {
  const L = sys.length;
  const xs = [
    0,
    L,
    ...sys.supports.map((s) => s.x),
    ...sys.pointLoads.map((p) => p.x),
    ...sys.moments.map((m) => m.x),
    ...sys.distributed.flatMap((d) => [d.x1, d.x2]),
  ]
    .map((x) => Math.min(Math.max(x, 0), L))
    .sort((a, b) => a - b);
  return xs.filter((x, i) => i === 0 || x - xs[i - 1] > 1e-9 * L);
}

/** Why the beam cannot carry load (a mechanism), or null if it is stable. */
export function stabilityProblem(sys: BeamSystem): string | null {
  if (sys.supports.length === 0) return "The beam has no supports.";
  if (sys.supports.some((s) => s.kind === "fixed")) return null;
  const positions = new Set(sys.supports.map((s) => s.x.toFixed(9)));
  if (positions.size >= 2) return null;
  return "A single pin or roller lets the beam rotate. Add a second support or make it fixed.";
}

/**
 * Shear and moment at x from everything left of the cut. With `includeAt`, concentrated
 * actions exactly at x are included (right-hand limit); without it, excluded (left-hand limit).
 */
export function internalForces(sys: BeamSystem, reactions: Reaction[], x: number, includeAt = true) {
  const tol = 1e-9 * sys.length;
  const isLeft = (xi: number) => (includeAt ? xi <= x + tol : xi < x - tol);
  let V = 0;
  let M = 0;
  for (const r of reactions) {
    const s = sys.supports.find((sp) => sp.id === r.supportId)!;
    if (!isLeft(s.x)) continue;
    V += r.F;
    M += r.F * (x - s.x) - r.M;
  }
  for (const p of sys.pointLoads) {
    if (!isLeft(p.x)) continue;
    V -= p.P;
    M -= p.P * (x - p.x);
  }
  for (const m of sys.moments) if (isLeft(m.x)) M -= m.M;
  for (const d of sys.distributed) {
    const a = d.x1;
    const b = Math.min(x, d.x2);
    if (b <= a) continue;
    const wa = d.w1;
    const wb = wAt(d, b);
    const W = ((b - a) * (wa + wb)) / 2;
    const Ws = ((b - a) / 6) * (a * (2 * wa + wb) + b * (wa + 2 * wb)); // ∫ w·s ds, exact for linear w
    V -= W;
    M -= x * W - Ws;
  }
  return { V, M };
}

// Finite-element nodes: every key point, with each interval split into equal elements.
function meshNodes(sys: BeamSystem, keys: number[]) {
  const nodes = [keys[0]];
  for (let i = 0; i + 1 < keys.length; i++) {
    const [a, b] = [keys[i], keys[i + 1]];
    const n = Math.max(1, Math.ceil((b - a) / (MAX_ELEMENT * sys.length)));
    for (let j = 1; j <= n; j++) nodes.push(a + ((b - a) * j) / n);
  }
  return nodes;
}

const nearest = (xs: number[], x: number) =>
  xs.reduce((best, xi, i) => (Math.abs(xi - x) < Math.abs(xs[best] - x) ? i : best), 0);

export function solveBeam(sys: BeamSystem): BeamResult {
  const problem = stabilityProblem(sys);
  if (problem) return { stable: false, message: problem };

  const section = sectionProps(sys.section);
  const EI = sys.E * section.I;
  const keys = keyPoints(sys);
  const xs = meshNodes(sys, keys);
  const n = xs.length;
  const K = Matrix.zeros(2 * n, 2 * n);
  const F = new Array<number>(2 * n).fill(0);

  // Two DOFs per node: v (up) and θ (CCW).
  for (let e = 0; e + 1 < n; e++) {
    const l = xs[e + 1] - xs[e];
    const k = EI / l ** 3;
    const ke = [
      [12, 6 * l, -12, 6 * l],
      [6 * l, 4 * l * l, -6 * l, 2 * l * l],
      [-12, -6 * l, 12, -6 * l],
      [6 * l, 2 * l * l, -6 * l, 4 * l * l],
    ];
    const dofs = [2 * e, 2 * e + 1, 2 * e + 2, 2 * e + 3];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) K.set(dofs[i], dofs[j], K.get(dofs[i], dofs[j]) + k * ke[i][j]);

    // Consistent nodal loads for a linearly varying load p (upward) over the element.
    const mid = (xs[e] + xs[e + 1]) / 2;
    for (const d of sys.distributed) {
      if (mid <= d.x1 || mid >= d.x2) continue;
      const pa = -wAt(d, xs[e]);
      const pb = -wAt(d, xs[e + 1]);
      F[dofs[0]] += (l * (7 * pa + 3 * pb)) / 20;
      F[dofs[1]] += (l * l * (3 * pa + 2 * pb)) / 60;
      F[dofs[2]] += (l * (3 * pa + 7 * pb)) / 20;
      F[dofs[3]] -= (l * l * (2 * pa + 3 * pb)) / 60;
    }
  }
  for (const p of sys.pointLoads) F[2 * nearest(xs, p.x)] -= p.P;
  for (const m of sys.moments) F[2 * nearest(xs, m.x) + 1] += m.M;

  const fixedDofs = new Set<number>();
  for (const s of sys.supports) {
    const i = nearest(xs, s.x);
    fixedDofs.add(2 * i);
    if (s.kind === "fixed") fixedDofs.add(2 * i + 1);
  }
  const free = Array.from({ length: 2 * n }, (_, i) => i).filter((i) => !fixedDofs.has(i));
  const uFree = solve(K.selection(free, free), Matrix.columnVector(free.map((i) => F[i]))).to1DArray();
  const u = new Array<number>(2 * n).fill(0);
  free.forEach((dof, i) => (u[dof] = uFree[i]));

  // Reactions R = K·u − F at the restrained DOFs. Supports sharing a node share one reaction.
  const Ku = K.mmul(Matrix.columnVector(u)).to1DArray();
  const claimed = new Set<number>();
  const reactions = sys.supports.map((s) => {
    const i = nearest(xs, s.x);
    const first = !claimed.has(i);
    claimed.add(i);
    return {
      supportId: s.id,
      F: first ? Ku[2 * i] - F[2 * i] : 0,
      M: first && s.kind === "fixed" ? Ku[2 * i + 1] - F[2 * i + 1] : 0,
    };
  });

  const diagram = sampleDiagram(sys, reactions, keys);
  const nodes = { x: xs, v: xs.map((_, i) => u[2 * i]), theta: xs.map((_, i) => u[2 * i + 1]) };

  // First index within round-off of the best, so ties (e.g. constant shear) resolve the same way everywhere.
  const argMax = (vals: number[], score: (v: number) => number) => {
    const best = Math.max(...vals.map(score));
    return vals.findIndex((v) => score(v) >= best - TIE * Math.abs(best));
  };
  const iV = argMax(diagram.V, Math.abs);
  const iMax = argMax(diagram.M, (m) => m);
  const iMin = argMax(diagram.M, (m) => -m);
  const scale = Math.max(...diagram.M.map(Math.abs), 1e-12);
  const maxSagging = diagram.M[iMax] > 1e-9 * scale ? { x: diagram.x[iMax], value: diagram.M[iMax] } : null;
  const maxHogging = diagram.M[iMin] < -1e-9 * scale ? { x: diagram.x[iMin], value: diagram.M[iMin] } : null;
  const Mabs = Math.max(maxSagging?.value ?? 0, -(maxHogging?.value ?? 0));
  const sigmaMax = (Mabs * section.c) / section.I;
  const solution: BeamSolution = {
    stable: true,
    section,
    EI,
    reactions,
    indeterminacy: sys.supports.reduce((r, s) => r + (s.kind === "fixed" ? 2 : 1), 0) - 2,
    diagram,
    nodes,
    maxShear: { x: diagram.x[iV], value: diagram.V[iV] },
    maxSagging,
    maxHogging,
    maxDeflection: { x: 0, value: 0 },
    sigmaMax,
    safetyFactor: sigmaMax > 0 ? sys.sigmaY / sigmaMax : Infinity,
  };
  solution.maxDeflection = maxDeflection(solution);
  return solution;
}

// V and M sampled along the beam. Each key interval is sampled from its right-hand limit at
// the start to its left-hand limit at the end, so jumps appear as vertical steps. Points where
// V crosses zero are added, because that is where M peaks.
function sampleDiagram(sys: BeamSystem, reactions: Reaction[], keys: number[]) {
  const L = sys.length;
  const out = { x: [0], V: [0], M: [0] };
  const push = (x: number, f: { V: number; M: number }) => {
    out.x.push(x);
    out.V.push(f.V);
    out.M.push(f.M);
  };
  for (let i = 0; i + 1 < keys.length; i++) {
    const [a, b] = [keys[i], keys[i + 1]];
    const n = Math.max(2, Math.ceil((SAMPLES * (b - a)) / L));
    const xs = Array.from({ length: n + 1 }, (_, j) => a + ((b - a) * j) / n);
    const at = (x: number, j: number) => internalForces(sys, reactions, x, j < n);
    const pts = xs.map((x, j) => ({ x, ...at(x, j) }));
    for (let j = 0; j < n; j++) {
      const [p, q] = [pts[j], pts[j + 1]];
      push(p.x, p);
      if (p.V * q.V >= 0) continue;
      let [lo, hi] = [p.x, q.x];
      for (let k = 0; k < 60; k++) {
        const mid = (lo + hi) / 2;
        if (internalForces(sys, reactions, mid).V * p.V > 0) lo = mid;
        else hi = mid;
      }
      const root = (lo + hi) / 2;
      push(root, internalForces(sys, reactions, root));
    }
    push(b, pts[n]);
  }
  push(L, internalForces(sys, reactions, L, true)); // closes the diagram (zero when in equilibrium)
  return out;
}

/** Deflection and slope at x by Hermite interpolation between finite-element nodes. */
export function deflectionAt(sol: BeamSolution, x: number) {
  const { x: xs, v, theta } = sol.nodes;
  let e = xs.findIndex((xi, i) => i + 1 < xs.length && x <= xs[i + 1]);
  if (e < 0) e = xs.length - 2;
  const l = xs[e + 1] - xs[e];
  const s = Math.min(Math.max((x - xs[e]) / l, 0), 1);
  const N = [1 - 3 * s * s + 2 * s ** 3, l * (s - 2 * s * s + s ** 3), 3 * s * s - 2 * s ** 3, l * (s ** 3 - s * s)];
  const dN = [-6 * s + 6 * s * s, l * (1 - 4 * s + 3 * s * s), 6 * s - 6 * s * s, l * (3 * s * s - 2 * s)];
  const q = [v[e], theta[e], v[e + 1], theta[e + 1]];
  return {
    v: N.reduce((sum, Ni, i) => sum + Ni * q[i], 0),
    theta: dN.reduce((sum, Ni, i) => sum + Ni * q[i], 0) / l,
  };
}

// Largest |v|: checks every node, plus the points where the slope crosses zero between nodes.
function maxDeflection(sol: BeamSolution): Extreme {
  const { x: xs, v, theta } = sol.nodes;
  let best: Extreme = { x: xs[0], value: v[0] };
  const consider = (x: number, value: number) => {
    if (Math.abs(value) > Math.abs(best.value) * (1 + TIE)) best = { x, value };
  };
  xs.forEach((x, i) => consider(x, v[i]));
  for (let e = 0; e + 1 < xs.length; e++) {
    if (theta[e] * theta[e + 1] >= 0) continue;
    let [lo, hi] = [xs[e], xs[e + 1]];
    for (let k = 0; k < 60; k++) {
      const mid = (lo + hi) / 2;
      if (deflectionAt(sol, mid).theta * theta[e] > 0) lo = mid;
      else hi = mid;
    }
    const root = (lo + hi) / 2;
    consider(root, deflectionAt(sol, root).v);
  }
  return best;
}
