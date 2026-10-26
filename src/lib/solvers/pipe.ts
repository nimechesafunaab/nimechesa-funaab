import { Matrix, solve } from "ml-matrix";
import type { Id, Pipe, PipeSystem, Pump } from "@/types/pipe";
import { frictionFactor, G, RE_LAMINAR, reynolds, type FlowRegime } from "./friction";

// Steady incompressible flow in a pipe network, solved with the global gradient (Newton) method
// used by EPANET: link flows Q and junction heads H are unknowns together.
// Node heads are total (energy) heads. Each pipe obeys H_up − H_down = h_f + h_m, where the
// minor losses include an automatic exit loss (K = 1) when it discharges into a reservoir or outlet.

export interface MinorLossResult {
  name: string;
  K: number;
  h: number; // m
}

export interface PipeFlow {
  id: Id;
  Q: number; // m³/s, + from a to b
  V: number; // mean velocity, m/s (≥ 0)
  Re: number;
  f: number;
  regime: FlowRegime | "given";
  hf: number; // friction loss, m
  minor: MinorLossResult[];
  hm: number; // total minor loss, m
  /** Energy and hydraulic grade lines at the a and b ends (fittings drawn at the inlet). */
  egl: [number, number];
  hgl: [number, number];
  /** Pressure at the a and b ends, Pa; null at a reservoir (inside the tank). */
  pressure: [number | null, number | null];
}

export interface PumpFlow {
  id: Id;
  Q: number; // m³/s
  H: number; // head added, m
  eta: number; // efficiency at this flow
  power: number; // shaft power, W
  closed: boolean; // non-return valve shut: the pump cannot beat the head it faces
}

export interface PipeSolution {
  ok: true;
  heads: Record<Id, number>; // total head at every node, m
  pipes: PipeFlow[];
  pumps: PumpFlow[];
  iterations: number;
  warnings: string[];
}

export type PipeResult = PipeSolution | { ok: false; message: string };

const area = (D: number) => (Math.PI * D * D) / 4;
const isFixed = (sys: PipeSystem, id: Id) => sys.nodes.find((n) => n.id === id)?.kind !== "junction";

/** Pump head at flow Q (affinity laws for the speed ratio). */
export function pumpHead(p: Pump, Q: number) {
  return p.speed ** 2 * p.H0 - (p.H0 / p.Qmax ** 2) * Q * Math.abs(Q);
}

/** Pump efficiency: a parabola through 0 at Q = 0 and ηmax at the best-efficiency flow. */
export function pumpEfficiency(p: Pump, Q: number) {
  const r = Q / (p.speed * p.Qbep);
  return Math.max(0.01, p.etaMax * (2 * r - r * r));
}

// K of the exit loss: kinetic energy is lost where the flow enters a reservoir or leaves as a jet.
function exitK(sys: PipeSystem, pipe: Pipe, Q: number) {
  return isFixed(sys, Q >= 0 ? pipe.b : pipe.a) ? 1 : 0;
}

/** Friction loss h_f (signed with Q) and its slope dh_f/dQ. */
function friction(sys: PipeSystem, pipe: Pipe, Q: number) {
  const A = area(pipe.D);
  const { rho, mu } = sys.fluid;
  const V = Q / A;
  const Re = reynolds(rho, V, pipe.D, mu);
  const q2 = (pipe.L / pipe.D) * (1 / (2 * G * A * A)); // h = f · q2 · Q|Q|
  if (pipe.f !== undefined) return { h: pipe.f * q2 * Q * Math.abs(Q), dh: 2 * pipe.f * q2 * Math.abs(Q), f: pipe.f, Re, regime: "given" as const };
  if (Re < RE_LAMINAR) {
    // Hagen–Poiseuille, linear in Q (and finite at Q = 0).
    const c = (128 * mu * pipe.L) / (Math.PI * rho * G * pipe.D ** 4);
    return { h: c * Q, dh: c, f: Re > 0 ? 64 / Re : Infinity, Re, regime: "laminar" as const };
  }
  const { f, regime } = frictionFactor(Re, pipe.roughness / pipe.D);
  return { h: f * q2 * Q * Math.abs(Q), dh: 2 * f * q2 * Math.abs(Q), f, Re, regime };
}

function pipeLoss(sys: PipeSystem, pipe: Pipe, Q: number) {
  const A = area(pipe.D);
  const K = pipe.minorLosses.reduce((s, m) => s + m.K, 0) + exitK(sys, pipe, Q);
  const fr = friction(sys, pipe, Q);
  const m = K / (2 * G * A * A);
  return { h: fr.h + m * Q * Math.abs(Q), dh: fr.dh + 2 * m * Math.abs(Q) };
}

type Link = { kind: "pipe"; id: Id; a: Id; b: Id; pipe: Pipe } | { kind: "pump"; id: Id; a: Id; b: Id; pump: Pump };

/** Why the network cannot be solved, or null. */
function topologyProblem(sys: PipeSystem, links: Link[]) {
  const fixed = sys.nodes.filter((n) => n.kind !== "junction");
  if (fixed.length === 0) return "Add a reservoir or an outlet: heads need a fixed reference.";
  const reached = new Set(fixed.map((n) => n.id));
  for (let grew = true; grew; ) {
    grew = false;
    for (const l of links) {
      if (reached.has(l.a) !== reached.has(l.b)) {
        reached.add(l.a);
        reached.add(l.b);
        grew = true;
      }
    }
  }
  const lost = sys.nodes.find((n) => !reached.has(n.id));
  return lost ? `${lost.label} is not connected to a reservoir or outlet.` : null;
}

/**
 * Newton iterations on [D A12; A21 0] [ΔQ; ΔH] = −[F1; F2], where F1 = h(Q) − (H_a − H_b) for
 * every link and F2 = inflow − outflow − demand at every junction. `extraDemand` adds outflow at
 * junctions (used to impose a pump flow when tracing the system curve).
 */
function solveNetwork(sys: PipeSystem, links: Link[], extraDemand: Record<Id, number> = {}) {
  const problem = topologyProblem(sys, links);
  if (problem) return { ok: false as const, message: problem };

  const junctions = sys.nodes.filter((n) => n.kind === "junction");
  const jIndex = new Map(junctions.map((j, i) => [j.id, i]));
  const fixedHead = new Map(sys.nodes.filter((n) => n.kind !== "junction").map((n) => [n.id, n.z]));
  const n = links.length;
  const m = junctions.length;

  const Q = links.map((l) => (l.kind === "pipe" ? area(l.pipe.D) : l.pump.speed * l.pump.Qmax * 0.5));
  const meanFixed = [...fixedHead.values()].reduce((s, z) => s + z, 0) / fixedHead.size;
  const H = junctions.map(() => meanFixed);
  const head = (id: Id) => fixedHead.get(id) ?? H[jIndex.get(id)!];
  const demand = junctions.map((j) => (j.kind === "junction" ? j.demand : 0) + (extraDemand[j.id] ?? 0));

  let iterations = 0;
  for (; iterations < 200; iterations++) {
    const J = Matrix.zeros(n + m, n + m);
    const F = new Array<number>(n + m).fill(0);
    links.forEach((l, k) => {
      const { h, dh } = l.kind === "pipe" ? pipeLoss(sys, l.pipe, Q[k]) : { h: -pumpHead(l.pump, Q[k]), dh: 2 * (l.pump.H0 / l.pump.Qmax ** 2) * Math.abs(Q[k]) };
      F[k] = h - (head(l.a) - head(l.b));
      J.set(k, k, Math.max(dh, 1e-8));
      const [ia, ib] = [jIndex.get(l.a), jIndex.get(l.b)];
      if (ia !== undefined) {
        J.set(k, n + ia, -1);
        J.set(n + ia, k, -1); // flow leaves a
        F[n + ia] -= Q[k];
      }
      if (ib !== undefined) {
        J.set(k, n + ib, 1);
        J.set(n + ib, k, 1); // flow enters b
        F[n + ib] += Q[k];
      }
    });
    junctions.forEach((_, i) => (F[n + i] -= demand[i]));

    const step = solve(J, Matrix.columnVector(F.map((v) => -v))).to1DArray();
    for (let k = 0; k < n; k++) Q[k] += step[k];
    for (let i = 0; i < m; i++) H[i] += step[n + i];
    // Converged when flows change by a tiny fraction of the largest flow and heads by < 1e-9 m.
    const qScale = Math.max(1e-9, ...Q.map(Math.abs));
    const dQ = Math.max(0, ...step.slice(0, n).map(Math.abs)) / qScale;
    const dH = Math.max(0, ...step.slice(n).map(Math.abs));
    if (dQ < 1e-11 && dH < 1e-9) break;
  }
  if (![...Q, ...H].every(Number.isFinite)) return { ok: false as const, message: "The solver did not converge." };

  const heads: Record<Id, number> = {};
  for (const node of sys.nodes) heads[node.id] = head(node.id);
  return { ok: true as const, Q, heads, iterations };
}

const linksOf = (sys: PipeSystem, closed: Set<Id>): Link[] => [
  ...sys.pipes.map((pipe) => ({ kind: "pipe" as const, id: pipe.id, a: pipe.a, b: pipe.b, pipe })),
  ...sys.pumps.filter((p) => !closed.has(p.id)).map((pump) => ({ kind: "pump" as const, id: pump.id, a: pump.a, b: pump.b, pump })),
];

export function solvePipeSystem(sys: PipeSystem): PipeResult {
  // Pumps carry a non-return valve: if one would run backwards, shut it and solve again.
  const closed = new Set<Id>();
  let links = linksOf(sys, closed);
  let net = solveNetwork(sys, links);
  for (let tries = 0; net.ok && tries < sys.pumps.length; tries++) {
    const solved = net;
    const backwards = links.filter((l, k) => l.kind === "pump" && solved.Q[k] < -1e-12);
    if (backwards.length === 0) break;
    backwards.forEach((l) => closed.add(l.id));
    links = linksOf(sys, closed);
    net = solveNetwork(sys, links);
  }
  if (!net.ok) return net;

  const { rho } = sys.fluid;
  const warnings: string[] = [];
  const flowOf = new Map(links.map((l, k) => [l.id, net.Q[k]]));
  const zOf = new Map(sys.nodes.map((n) => [n.id, n.z]));

  const pipes = sys.pipes.map((pipe): PipeFlow => {
    const Q = flowOf.get(pipe.id)!;
    const A = area(pipe.D);
    const V = Math.abs(Q) / A;
    const vh = (V * V) / (2 * G);
    const fr = friction(sys, pipe, Q);
    const minor = [
      ...pipe.minorLosses.map((ml) => ({ name: ml.name, K: ml.K, h: ml.K * vh })),
      ...(exitK(sys, pipe, Q) ? [{ name: "Exit (velocity head)", K: 1, h: vh }] : []),
    ];
    const hFittings = pipe.minorLosses.reduce((s, ml) => s + ml.K, 0) * vh;
    // Upstream end (by flow direction): total head less the fittings; friction then falls linearly.
    const up = Q >= 0 ? pipe.a : pipe.b;
    const eglUp = net.heads[up] - hFittings;
    const eglDown = eglUp - Math.abs(fr.h);
    const egl: [number, number] = Q >= 0 ? [eglUp, eglDown] : [eglDown, eglUp];
    const hgl: [number, number] = [egl[0] - vh, egl[1] - vh];
    const pressureAt = (id: Id, h: number) =>
      sys.nodes.find((nd) => nd.id === id)?.kind === "reservoir" ? null : rho * G * (h - zOf.get(id)!);
    return {
      id: pipe.id,
      Q,
      V,
      Re: fr.Re,
      f: fr.f,
      regime: fr.regime,
      hf: Math.abs(fr.h),
      minor,
      hm: minor.reduce((s, ml) => s + ml.h, 0),
      egl,
      hgl,
      pressure: [pressureAt(pipe.a, hgl[0]), pressureAt(pipe.b, hgl[1])],
    };
  });

  const pumps = sys.pumps.map((p): PumpFlow => {
    if (closed.has(p.id)) {
      warnings.push(`${p.label} cannot overcome the head it faces, so its non-return valve stays shut.`);
      return { id: p.id, Q: 0, H: net.heads[p.b] - net.heads[p.a], eta: 0, power: 0, closed: true };
    }
    const Q = flowOf.get(p.id)!;
    const H = pumpHead(p, Q);
    if (H < 0) warnings.push(`${p.label} runs beyond the end of its curve (negative head).`);
    const eta = pumpEfficiency(p, Q);
    return { id: p.id, Q, H, eta, power: (rho * G * Q * H) / eta, closed: false };
  });

  for (const pf of pipes) {
    if (pf.regime === "transitional") {
      warnings.push(`Pipe ${sys.pipes.find((p) => p.id === pf.id)!.label} is transitional (2000 < Re < 4000): f is uncertain.`);
    }
  }
  return { ok: true, heads: net.heads, pipes, pumps, iterations: net.iterations, warnings };
}

/**
 * System curve seen by one pump: the head it must add, H_b − H_a, to push flow Q through the
 * rest of the network (other pumps keep running).
 */
export function systemCurve(sys: PipeSystem, pumpId: Id, points = 41): { Q: number[]; H: number[] } | null {
  const pump = sys.pumps.find((p) => p.id === pumpId);
  if (!pump) return null;
  const links = linksOf(sys, new Set([pumpId]));
  const out = { Q: [] as number[], H: [] as number[] };
  const qEnd = 1.15 * pump.speed * pump.Qmax;
  for (let i = 0; i < points; i++) {
    const q = (qEnd * i) / (points - 1);
    const extra: Record<Id, number> = {};
    if (!isFixed(sys, pump.a)) extra[pump.a] = q; // the pump draws q out of its suction node…
    if (!isFixed(sys, pump.b)) extra[pump.b] = -q; // …and delivers it into its discharge node
    const net = solveNetwork(sys, links, extra);
    if (!net.ok) return null;
    out.Q.push(q);
    out.H.push(net.heads[pump.b] - net.heads[pump.a]);
  }
  return out;
}
