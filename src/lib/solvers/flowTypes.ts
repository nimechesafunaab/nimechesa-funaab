// Types of flow in a Reynolds apparatus: continuity along a pipe of changing diameter, the
// Reynolds number and regime, developing and fully developed velocity profiles, vorticity, and
// the compressibility of a gas (isentropic and subsonic). Every function here is pure.
//
// The entrance region uses a simple model: a uniform, irrotational core between boundary
// layers that thicken until they meet at the entrance length. Inside the layers the profile is
// the fully developed shape (parabolic, or the 1/n power law for turbulent flow), and the core
// speed is whatever conserves mass. A sudden change of diameter starts a new entrance region.

import { fmt } from "@/lib/format";
import type { FlowSchedule, FlowTypesSystem, Meter } from "@/types/flowTypes";
import { colebrook, RE_LAMINAR, RE_TURBULENT, type FlowRegime } from "./friction";

type Sys = FlowTypesSystem;
export type Vec3 = { x: number; y: number; z: number };

const area = (D: number) => (Math.PI * D * D) / 4;
const LITRES_PER_MIN = 60000; // per m³/s

/* ---------- Geometry ---------- */

export const pipeLength = (sys: Pick<Sys, "sections">) => sys.sections.reduce((s, p) => s + p.length, 0);

/** Where each section starts, m from the inlet. */
export const sectionStarts = (sys: Pick<Sys, "sections">) => sys.sections.map((_, i) => pipeLength({ sections: sys.sections.slice(0, i) }));

/** The section containing x (clamped to the pipe) and the local diameter. At a joint, the downstream one. */
export function sectionAt(sys: Pick<Sys, "sections">, x: number): { index: number; x0: number; D: number } {
  let x0 = 0;
  const last = sys.sections.length - 1;
  for (let i = 0; i <= last; i++) {
    const s = sys.sections[i];
    if (x < x0 + s.length || i === last) {
      const f = Math.min(Math.max((x - x0) / s.length, 0), 1);
      return { index: i, x0, D: s.dIn + (s.dOut - s.dIn) * f };
    }
    x0 += s.length;
  }
  return { index: -1, x0: 0, D: NaN };
}

const frustum = (L: number, d0: number, d1: number) => (Math.PI * L * (d0 * d0 + d0 * d1 + d1 * d1)) / 12;

/** Volume of pipe between the inlet and x. */
export function volumeTo(sys: Pick<Sys, "sections">, x: number) {
  let [v, x0] = [0, 0];
  for (const s of sys.sections) {
    if (x <= x0) break;
    const l = Math.min(x - x0, s.length);
    v += frustum(l, s.dIn, s.dIn + ((s.dOut - s.dIn) * l) / s.length);
    x0 += s.length;
  }
  return v;
}

const sudden = (a: { dOut: number }, b: { dIn: number }) => Math.abs(b.dIn - a.dOut) > 1e-6 * Math.max(a.dOut, b.dIn);

/* ---------- Valve schedule ---------- */

/** Flow rate at the inlet and its rate of change. */
export function flowRate(s: FlowSchedule, t: number): { Q: number; dQdt: number } {
  if (s.kind === "steady") return { Q: s.Q, dQdt: 0 };
  if (s.kind === "ramp") {
    if (t <= 0) return { Q: s.Q0, dQdt: 0 };
    if (t >= s.duration) return { Q: s.Q1, dQdt: 0 };
    const rate = (s.Q1 - s.Q0) / s.duration;
    return { Q: s.Q0 + rate * t, dQdt: rate };
  }
  const w = (2 * Math.PI) / s.period;
  return { Q: s.Q * (1 + s.amplitude * Math.sin(w * t)), dQdt: s.Q * s.amplitude * w * Math.cos(w * t) };
}

/** Volume that has entered the pipe since t = 0. */
export function volumePassed(s: FlowSchedule, t: number) {
  if (s.kind === "steady") return s.Q * t;
  if (s.kind === "ramp") {
    const tr = Math.min(Math.max(t, 0), s.duration);
    return s.Q0 * tr + ((s.Q1 - s.Q0) * tr * tr) / (2 * s.duration) + s.Q1 * Math.max(t - s.duration, 0);
  }
  const w = (2 * Math.PI) / s.period;
  return s.Q * (t + (s.amplitude * (1 - Math.cos(w * t))) / w);
}

/** Every flow rate the schedule passes through, for slider ranges and checks. */
export const scheduleRange = (s: FlowSchedule): [number, number] =>
  s.kind === "steady" ? [s.Q, s.Q] : s.kind === "ramp" ? [Math.min(s.Q0, s.Q1), Math.max(s.Q0, s.Q1)] : [s.Q * (1 - s.amplitude), s.Q * (1 + s.amplitude)];

/* ---------- Regime ---------- */

export const regimeOf = (Re: number): FlowRegime => (Re < RE_LAMINAR ? "laminar" : Re > RE_TURBULENT ? "turbulent" : "transitional");

/** Fraction of the time a transitional flow is turbulent: 0 at Re = 2000 rising to 1 at 4000. */
export const intermittency = (Re: number) => Math.min(Math.max((Re - RE_LAMINAR) / (RE_TURBULENT - RE_LAMINAR), 0), 1);

/** Turbulence intensity u′/V in the core of a pipe, I ≈ 0.16 Re^(−1/8). */
export const turbulenceIntensity = (Re: number) => 0.16 * Re ** (-1 / 8);

/** Entrance length: Le = 0.06 Re D (laminar) or 4.4 Re^(1/6) D (turbulent). */
export const entranceLength = (Re: number, D: number, turbulent: boolean) => (turbulent ? 4.4 * Re ** (1 / 6) * D : 0.06 * Re * D);

let lastN = { Re: NaN, n: NaN }; // Colebrook iterates, and the dye asks for the same Re many times a frame

/** Power-law exponent n in u = u_max(1 − r/R)^(1/n), from n ≈ 1/√f for a smooth pipe. */
export function powerLawN(Re: number) {
  if (Re !== lastN.Re) lastN = { Re, n: 1 / Math.sqrt(colebrook(Math.max(Re, 1000), 0)) };
  return lastN.n;
}

/** Mean over maximum velocity for the 1/n power law: V/u_max = 2n²/((n + 1)(2n + 1)). */
export const powerLawMeanRatio = (n: number) => (2 * n * n) / ((n + 1) * (2 * n + 1));

/* ---------- Compressible flow (isentropic, subsonic) ---------- */

const bracket = (k: number, M: number) => 1 + ((k - 1) / 2) * M * M;
export const areaRatio = (M: number, k: number) => (1 / M) * ((2 / (k + 1)) * bracket(k, M)) ** ((k + 1) / (2 * (k - 1)));
export const densityRatio = (M: number, k: number) => bracket(k, M) ** (-1 / (k - 1));
export const temperatureRatio = (M: number, k: number) => 1 / bracket(k, M);

let lastMach = { ratio: NaN, k: NaN, M: NaN }; // stations along a straight section share one ratio

/** Subsonic Mach number with area ratio A/A* (≥ 1), by bisection. NaN when A < A*. */
export function subsonicMach(ratio: number, k: number) {
  if (ratio === lastMach.ratio && k === lastMach.k) return lastMach.M;
  const M = bisectMach(ratio, k);
  lastMach = { ratio, k, M };
  return M;
}

function bisectMach(ratio: number, k: number) {
  if (!(ratio >= 1)) return NaN;
  if (ratio === Infinity) return 0;
  let [lo, hi] = [1e-12, 1];
  for (let i = 0; i < 45; i++) {
    const mid = (lo + hi) / 2;
    if (areaRatio(mid, k) > ratio) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

type GasInlet = { ok: true; mdot: number; Astar: number; M: number } | { ok: false; message: string };

let lastInlet: { sys: Sys; Q: number; inlet: GasInlet } | null = null;

/** Gas drawn from the tank at rest (p0, T0, ρ0) and accelerated isentropically to V = Q/A at the inlet. */
function gasInlet(sys: Sys, Q: number): GasInlet {
  if (lastInlet?.sys !== sys || lastInlet.Q !== Q) lastInlet = { sys, Q, inlet: gasInletOf(sys, Q) };
  return lastInlet.inlet;
}

function gasInletOf(sys: Sys, Q: number): GasInlet {
  const { k, R, T0 } = sys.fluid.gas!;
  const A = area(sys.sections[0].dIn);
  const V = Q / A;
  const T = T0 - (V * V) / ((2 * k * R) / (k - 1));
  if (!(T > 0)) return { ok: false, message: "That inlet velocity is more than the gas can reach from rest. Reduce the flow rate." };
  const M = V / Math.sqrt(k * R * T);
  if (M >= 1) return { ok: false, message: `The inlet would be supersonic (M = ${fmt(M)}). This module covers subsonic flow only.` };
  const rho = sys.fluid.rho * (T / T0) ** (1 / (k - 1));
  return { ok: true, mdot: rho * V * A, Astar: A / areaRatio(M, k), M };
}

/* ---------- Mean (one-dimensional) flow ---------- */

export interface MeanFlow {
  D: number;
  A: number;
  V: number; // mean velocity Q/A, m/s
  rho: number;
  mdot: number; // kg/s
  Re: number;
  M: number; // 0 for a liquid
}

/** Mean flow through a cross-section of diameter D: AV = Q for a liquid, ρAV = ṁ for a gas. */
export function meanFlowAt(sys: Sys, D: number, Q: number, inlet = sys.fluid.gas && Q > 0 ? gasInlet(sys, Q) : null): MeanFlow {
  const { fluid } = sys;
  const A = area(D);
  if (!inlet) {
    const V = Q / A;
    return { D, A, V, rho: fluid.rho, mdot: fluid.rho * Q, Re: (fluid.rho * V * D) / fluid.mu, M: 0 };
  }
  if (!inlet.ok) return { D, A, V: NaN, rho: NaN, mdot: NaN, Re: NaN, M: NaN };
  const { k, R, T0 } = fluid.gas!;
  const M = subsonicMach(A / inlet.Astar, k);
  const rho = fluid.rho * densityRatio(M, k);
  const V = M * Math.sqrt(k * R * T0 * temperatureRatio(M, k));
  return { D, A, V, rho, mdot: inlet.mdot, Re: (4 * inlet.mdot) / (Math.PI * D * fluid.mu), M };
}

export const meanFlow = (sys: Sys, x: number, Q: number) => meanFlowAt(sys, sectionAt(sys, x).D, Q);

/**
 * How far the boundary layers have grown at x, as a fraction of the entrance length (1 = fully
 * developed), for laminar and for turbulent flow. Re·D = 4ṁ/(πμ) = C is the same everywhere, so
 * the laminar Le = 0.06 C does not depend on D, and the turbulent Le = 4.4 C^(1/6) D^(5/6).
 */
export function development(sys: Sys, x: number, mdot: number) {
  const C = (4 * mdot) / (Math.PI * sys.fluid.mu);
  if (!(C > 0)) return { lam: Infinity, turb: Infinity };
  const turbK = 4.4 * C ** (1 / 6);
  let [lam, turb, x0] = [0, 0, 0];
  for (let i = 0; i < sys.sections.length; i++) {
    const s = sys.sections[i];
    if (i > 0) {
      if (x < x0) break;
      if (sudden(sys.sections[i - 1], s)) [lam, turb] = [0, 0];
    }
    const l = Math.min(Math.max(x - x0, 0), s.length);
    const slope = (s.dOut - s.dIn) / s.length;
    const d1 = s.dIn + slope * l;
    lam += l / (0.06 * C);
    turb += (Math.abs(slope) < 1e-9 ? l * s.dIn ** (-5 / 6) : (6 / slope) * (d1 ** (1 / 6) - s.dIn ** (1 / 6))) / turbK;
    x0 += s.length;
  }
  return { lam, turb };
}

/* ---------- Velocity profile at a station ---------- */

export interface Station extends MeanFlow {
  x: number;
  R: number;
  turbulent: boolean; // this slab of fluid is turbulent (always above Re 4000, in puffs between 2000 and 4000)
  n: number; // power-law exponent when turbulent
  delta: number; // boundary-layer thickness / R (1 = fully developed)
  Uc: number; // core (centre-line) velocity
  I1: number; // ∫₀¹ s dη and ∫₀¹ s·η dη for the profile shape s
  I2: number;
}

const PUFF_LENGTH = 20; // turbulent puffs in transitional pipe flow are about 20 diameters long

function hash01(n: number) {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Whether the fluid at x is turbulent at time t. Between Re 2000 and 4000 the inlet sheds
 * puffs at random, a fraction γ of the time; each puff is labelled by the volume that entered
 * before it, so it travels down the pipe with the flow.
 */
export function isTurbulentAt(sys: Sys, x: number, t: number, Re: number) {
  const g = intermittency(Re);
  if (g <= 0) return false;
  if (g >= 1) return true;
  const D = sys.sections[0].dIn;
  const slab = (volumePassed(sys.flow, t) - volumeTo(sys, x)) / (area(D) * PUFF_LENGTH * D);
  return hash01(Math.floor(slab)) < g;
}

// Profile shape inside the boundary layer, s(η) with η = distance from the wall / δ, and its integrals
// S1 = ∫s dη and S2 = ∫s·η dη. Laminar: s = 2η − η². Turbulent: s = η^(1/n).
const shape = (st: Station, e: number) => (st.turbulent ? e ** (1 / st.n) : 2 * e - e * e);
const shapeSlope = (st: Station, e: number) => (st.turbulent ? (1 / st.n) * Math.max(e, 0.02) ** (1 / st.n - 1) : 2 - 2 * e);
const S1 = (st: Station, e: number) => (st.turbulent ? e ** (1 + 1 / st.n) / (1 + 1 / st.n) : e * e - (e * e * e) / 3);
const S2 = (st: Station, e: number) => (st.turbulent ? e ** (2 + 1 / st.n) / (2 + 1 / st.n) : (2 * e * e * e) / 3 - (e * e * e * e) / 4);

/** Velocity profile at x and time t. Pass `turbulent` to force the state (otherwise puffs decide). */
export function stationAt(sys: Sys, x: number, t: number, turbulent?: boolean): Station {
  const m = meanFlow(sys, x, flowRate(sys.flow, t).Q);
  const turb = turbulent ?? isTurbulentAt(sys, x, t, m.Re);
  const dev = development(sys, x, m.mdot);
  const n = turb ? powerLawN(m.Re) : 0;
  const [I1, I2] = turb ? [n / (n + 1), n / (2 * n + 1)] : [2 / 3, 5 / 12];
  const d = Math.min(1, turb ? dev.turb ** 0.8 : Math.sqrt(dev.lam));
  // Mass: V/2 = Uc·[(1 − δ)²/2 + δ·I1 − δ²·I2] (δ as a fraction of R).
  const Uc = m.V / ((1 - d) ** 2 + 2 * d * I1 - 2 * d * d * I2);
  return { ...m, x, R: m.D / 2, turbulent: turb, n, delta: d, Uc, I1, I2 };
}

/** Axial velocity at radius r (|r| ≤ R). */
export function axialVelocity(st: Station, r: number) {
  const y = st.R - Math.abs(r); // distance from the wall
  if (y <= 0) return 0;
  const delta = st.delta * st.R;
  return y >= delta ? st.Uc : st.Uc * shape(st, y / delta);
}

/**
 * Vorticity in the drawing plane, 2ω_z = ∂v/∂x − ∂u/∂y ≈ −∂u/∂y, at signed radius r (y = r).
 * The rotation ω_z (Bansal) is half of it, and is what a paddle wheel turns at.
 * Positive is anticlockwise: above the axis the fluid nearer the centre is faster.
 */
export function vorticity(st: Station, r: number) {
  const y = st.R - Math.abs(r);
  const delta = st.delta * st.R;
  if (y <= 0 || y >= delta || delta <= 0) return 0;
  return (Math.sign(r) * st.Uc * shapeSlope(st, y / delta)) / delta;
}

/** Volume flow through the circle of radius r, Ψ = ∫₀ʳ u 2πr dr. Ψ(R) = Q. */
export function fluxWithin(st: Station, r: number) {
  const { R, Uc } = st;
  const delta = st.delta * R;
  const core = R - delta;
  const rr = Math.min(Math.abs(r), R);
  if (rr <= core) return Math.PI * Uc * rr * rr;
  const e = (R - rr) / delta;
  return Math.PI * Uc * core * core + 2 * Math.PI * Uc * delta * (R * (st.I1 - S1(st, e)) - delta * (st.I2 - S2(st, e)));
}

/** Radius inside which the share f of the flow passes. Safeguarded Newton on r², from a guess. */
export function radiusAt(st: Station, f: number, guess: number) {
  const total = fluxWithin(st, st.R);
  if (!(total > 0) || !Number.isFinite(f)) return Math.min(Math.abs(guess), st.R);
  const target = f * total;
  const core = st.R * (1 - st.delta);
  if (target <= Math.PI * st.Uc * core * core) return Math.sqrt(target / (Math.PI * st.Uc));
  let [lo, hi] = [core * core, st.R * st.R];
  let s = Math.min(Math.max(guess * guess, lo), hi);
  for (let i = 0; i < 30; i++) {
    const r = Math.sqrt(s);
    const err = fluxWithin(st, r) - target;
    if (Math.abs(err) <= 1e-10 * total) break;
    if (err > 0) hi = s;
    else lo = s;
    const u = axialVelocity(st, r); // dΨ/d(r²) = πu
    let next = u > 0 ? s - err / (Math.PI * u) : NaN;
    if (!(next > lo && next < hi)) next = (lo + hi) / 2;
    s = next;
  }
  return Math.sqrt(s);
}

/**
 * Moves a fluid particle with the mean flow for dt. The axial step is a midpoint step; the radius
 * then keeps the same share of the flow inside it, so a contraction or the growing boundary
 * layers squeeze particles towards the axis exactly as continuity requires.
 */
export function advanceMean(p: Vec3, dt: number, station: (x: number) => Station): Vec3 {
  const r = Math.hypot(p.y, p.z);
  const s0 = station(p.x);
  const xm = p.x + 0.5 * dt * axialVelocity(s0, r);
  const sm = station(xm);
  // Where the profile does not change (fully developed flow in a straight pipe), r stays put.
  const f = sameProfile(sm, s0) ? NaN : fluxWithin(s0, r) / fluxWithin(s0, s0.R);
  const x = p.x + dt * axialVelocity(sm, Number.isNaN(f) ? r : radiusAt(sm, f, r));
  const s1 = station(x);
  if (sameProfile(s1, s0)) return { x, y: p.y, z: p.z };
  const r1 = radiusAt(s1, Number.isNaN(f) ? fluxWithin(s0, r) / fluxWithin(s0, s0.R) : f, r);
  const k = r > 0 ? r1 / r : 0;
  return { x, y: p.y * k, z: p.z * k };
}

const sameProfile = (a: Station, b: Station) => a === b || (a.R === b.R && a.Uc === b.Uc && a.delta === b.delta && a.n === b.n);

/* ---------- Whole-pipe solution ---------- */

export interface SectionSummary {
  id: string;
  D: [number, number];
  V: [number, number];
  Re: [number, number];
  M: [number, number];
  rhoRatio: [number, number]; // ρ/ρ₀
}

export type FlowTypesResult =
  | {
      ok: true;
      t: number;
      Q: number;
      dQdt: number;
      length: number;
      inlet: MeanFlow;
      outlet: MeanFlow;
      sections: SectionSummary[];
      Le: { laminar: number; turbulent: number }; // from the inlet Reynolds number
    }
  | { ok: false; message: string };

export function solveFlowTypes(sys: Sys, t: number): FlowTypesResult {
  if (sys.sections.length === 0) return { ok: false, message: "Add a pipe section." };
  if (sys.sections.some((s) => !(s.length > 0 && s.dIn > 0 && s.dOut > 0))) return { ok: false, message: "Every section needs a positive length and diameter." };
  const range = scheduleRange(sys.flow);
  if (range[0] < 0) return { ok: false, message: "The flow rate cannot be negative." };
  const { Q, dQdt } = flowRate(sys.flow, t);

  let inlet: GasInlet | null = null;
  if (sys.fluid.gas && Q > 0) {
    // Check the largest flow the schedule reaches, so a ramp does not choke halfway through.
    const worst = gasInlet(sys, range[1]);
    if (!worst.ok) return { ok: false, message: worst.message };
    const Dmin = Math.min(...sys.sections.flatMap((s) => [s.dIn, s.dOut]));
    if (area(Dmin) < worst.Astar * (1 - 1e-9)) {
      return { ok: false, message: `Choked: the ${fmt(Dmin * 1000)} mm throat would need M = 1 before the flow gets through. Reduce Q or widen the throat.` };
    }
    inlet = gasInlet(sys, Q);
  }

  const at = (D: number) => meanFlowAt(sys, D, Q, inlet);
  const k = sys.fluid.gas?.k ?? 1.4;
  const sections = sys.sections.map((s): SectionSummary => {
    const [a, b] = [at(s.dIn), at(s.dOut)];
    const ratio = (m: MeanFlow) => (sys.fluid.gas ? densityRatio(m.M, k) : 1);
    return { id: s.id, D: [s.dIn, s.dOut], V: [a.V, b.V], Re: [a.Re, b.Re], M: [a.M, b.M], rhoRatio: [ratio(a), ratio(b)] };
  });
  const first = at(sys.sections[0].dIn);
  const last = at(sys.sections[sys.sections.length - 1].dOut);
  return {
    ok: true,
    t,
    Q,
    dQdt,
    length: pipeLength(sys),
    inlet: first,
    outlet: last,
    sections,
    Le: { laminar: entranceLength(first.Re, first.D, false), turbulent: entranceLength(first.Re, first.D, true) },
  };
}

/* ---------- Classification ---------- */

export interface FlowClass {
  pair: string; // "Steady / unsteady"
  options: string[]; // the types in this pair: ["Steady", "Unsteady"]
  active: string[]; // which of them apply here (two when the flow changes along the pipe)
  label: string; // "Steady"
  detail: string; // why, with numbers
}

export type Representation = "1d" | "2d" | "3d";

const lpm = (Q: number) => `${fmt(Q * LITRES_PER_MIN)} L/min`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const ladder: FlowRegime[] = ["laminar", "transitional", "turbulent"];

/** Regimes met along the pipe, in flow order, without repeats: ["laminar", "transitional"]. */
export function regimesAlong(sections: SectionSummary[]): FlowRegime[] {
  const out: FlowRegime[] = [];
  for (const s of sections) {
    // Re varies monotonically along a taper, so every regime between the two ends is passed.
    const [a, b] = s.Re.map((Re) => ladder.indexOf(regimeOf(Re)));
    const step = b >= a ? 1 : -1;
    for (let i = a; i !== b + step; i += step) if (out[out.length - 1] !== ladder[i]) out.push(ladder[i]);
  }
  return out;
}

export function classifyFlow(sys: Sys, sol: Extract<FlowTypesResult, { ok: true }>, view: Representation): FlowClass[] {
  const regimes = regimesAlong(sol.sections);
  const Res = sol.sections.flatMap((s) => s.Re);
  const [ReMin, ReMax] = [Math.min(...Res), Math.max(...Res)];
  const Ds = sol.sections.flatMap((s) => s.D);
  const Vs = sol.sections.flatMap((s) => s.V);
  const anyTurbulence = regimes.some((r) => r !== "laminar");
  const gas = !!sys.fluid.gas;

  let time: FlowClass;
  if (sol.dQdt !== 0) {
    const what = sys.flow.kind === "pulsating" ? `Q pulses with a period of ${fmt(sys.flow.period)} s` : `the valve is ${sol.dQdt > 0 ? "opening" : "closing"}, dQ/dt = ${fmt(sol.dQdt * LITRES_PER_MIN)} L/min per second`;
    time = { pair: "Steady / unsteady", options: ["Steady", "Unsteady"], active: ["Unsteady"], label: "Unsteady", detail: `${cap(what)}, so the velocity at any point changes with time: ∂V/∂t ≠ 0.` };
  } else {
    time = {
      pair: "Steady / unsteady",
      options: ["Steady", "Unsteady"],
      active: ["Steady"],
      label: "Steady",
      detail: `Q = ${lpm(sol.Q)} does not change, so ∂V/∂t = 0.${anyTurbulence ? " Turbulent eddies fluctuate, but about a steady mean." : ""}`,
    };
  }

  const [Dmin, Dmax] = [Math.min(...Ds), Math.max(...Ds)];
  const developing = Math.min(regimes[0] === "turbulent" ? sol.Le.turbulent : sol.Le.laminar, sol.length);
  const space: FlowClass =
    Dmax - Dmin < 1e-9 * Dmax
      ? {
          pair: "Uniform / non-uniform",
          options: ["Uniform", "Non-uniform"],
          active: ["Uniform"],
          label: "Uniform",
          detail: `One diameter throughout, so V = Q/A = ${fmt(sol.inlet.V)} m/s at every section.${developing > 0.05 * sol.length ? ` The profile itself still develops over the first ${fmt(developing)} m.` : ""}`,
        }
      : {
          pair: "Uniform / non-uniform",
          options: ["Uniform", "Non-uniform"],
          active: ["Non-uniform"],
          label: "Non-uniform",
          detail: `D changes between ${fmt(Dmin * 1000)} and ${fmt(Dmax * 1000)} mm, so V changes from ${fmt(Math.min(...Vs))} to ${fmt(Math.max(...Vs))} m/s along the pipe (${gas ? "ρ₁A₁V₁ = ρ₂A₂V₂" : "A₁V₁ = A₂V₂"}).`,
        };

  const reText = ReMax - ReMin < 0.5 ? `Re = ${fmt(ReMin)}` : `Re runs from ${fmt(sol.inlet.Re)} to ${fmt(sol.outlet.Re)} along the pipe`;
  const transitional = regimes.includes("transitional") ? " Between 2000 and 4000, turbulent puffs come and go." : "";
  const regime: FlowClass = {
    pair: "Laminar / transitional / turbulent",
    options: ladder.map(cap),
    active: regimes.map(cap),
    label: regimes.map(cap).join(" → "),
    detail: `${reText} (laminar below 2000, turbulent above 4000).${transitional}`,
  };

  const core = developing > 0.05 * sol.length;
  const rotation: FlowClass = {
    pair: "Rotational / irrotational",
    options: ["Rotational", "Irrotational"],
    active: core ? ["Rotational", "Irrotational"] : ["Rotational"],
    label: core ? "Rotational, irrotational core" : "Rotational",
    detail: `Shear at the wall gives a rotation ω = −½ ∂u/∂r ≠ 0, so fluid elements spin.${core ? ` Near the inlet the uniform core has ω = 0: it is irrotational until the boundary layers meet, about ${fmt(developing)} m in.` : ""}`,
  };

  const compress = { pair: "Compressible / incompressible", options: ["Incompressible", "Compressible"] };
  let density: FlowClass;
  if (!gas) density = { ...compress, active: ["Incompressible"], label: "Incompressible", detail: `A liquid: ρ = ${fmt(sys.fluid.rho)} kg/m³ stays constant, so AV = const.` };
  else {
    const Ms = sol.sections.flatMap((s) => s.M);
    const Mmax = Math.max(...Ms);
    const drop = 1 - Math.min(...sol.sections.flatMap((s) => s.rhoRatio));
    density =
      Mmax > 0.3
        ? { ...compress, active: ["Compressible"], label: "Compressible", detail: `M reaches ${fmt(Mmax)}, so ρ falls ${fmt(drop * 100)}% below the tank value: ρAV = const, not AV.` }
        : { ...compress, active: ["Incompressible"], label: "Incompressible (M ≤ 0.3)", detail: `M is at most ${fmt(Mmax)}, so ρ changes by only ${fmt(drop * 100)}%: the gas behaves as incompressible.` };
  }

  const dim = { pair: "1D / 2D / 3D", options: ["1D", "2D", "3D"] };
  const dims: Record<Representation, FlowClass> = {
    "1d": { ...dim, active: ["1D"], label: "1D (mean velocity)", detail: "One velocity per section, V = Q/A, varying only with x. Pipe hydraulics treats flow this way." },
    "2d": { ...dim, active: ["2D"], label: "2D: u(x, r)", detail: "The flow is axisymmetric, so the velocity depends on two coordinates: distance along the pipe and radius." },
    "3d": {
      ...dim,
      active: ["3D"],
      label: "3D",
      detail: anyTurbulence ? "Turbulent eddies move in all three directions, so the instantaneous flow is fully three-dimensional." : "The real flow fills three dimensions, but laminar pipe flow is axisymmetric, so x and r describe it exactly.",
    },
  };

  return [time, space, regime, rotation, density, dims[view]];
}

/* ---------- Paddle-wheel meters ---------- */

export interface MeterReading {
  x: number;
  r: number; // m, signed
  u: number;
  vorticity: number; // 2ω_z, 1/s (anticlockwise +)
  rotation: number; // ω_z = ½ vorticity, rad/s: the paddle wheel's speed
  Re: number;
  turbulent: boolean;
  irrotational: boolean;
}

export function meterReading(sys: Sys, meter: Meter, t: number): MeterReading {
  const x = Math.min(Math.max(meter.x, 0), pipeLength(sys));
  const st = stationAt(sys, x, t);
  const r = meter.r * st.R;
  const vort = vorticity(st, r);
  return { x, r, u: axialVelocity(st, r), vorticity: vort, rotation: vort / 2, Re: st.Re, turbulent: st.turbulent, irrotational: Math.abs(vort) < (1e-3 * st.V) / st.R };
}
