// Flow kinematics: superposed elementary flows and typed fields. For any point it gives the
// velocity, the stream function and velocity potential (when they exist), the velocity gradient
// and what it means (linear and angular deformation, rotation, vorticity, continuity) and the
// acceleration; round any loop it gives the circulation and the net outflow. Pure functions.
//
// Sign convention (R.K. Bansal): u = −∂φ/∂x, v = −∂φ/∂y and u = −∂ψ/∂y, v = ∂ψ/∂x.
// Rotation ω = ½ curl V, so ω_z = ½(∂v/∂x − ∂u/∂y), and vorticity = 2ω.

import { fmt } from "@/lib/format";
import type { CustomField, FlowElement, KinematicsSystem, Loop } from "@/types/kinematics";
import { compile, ExprError, usesVariable, type Compiled } from "./expr";
import type { FlowClass } from "./flowTypes";

type Sys = KinematicsSystem;
export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];

const TAU = 2 * Math.PI;
const rad = (deg: number) => (deg * Math.PI) / 180;

/* ---------- Typed fields ---------- */

type CompiledField = { ok: true; psi?: Compiled; phi?: Compiled; u?: Compiled; v?: Compiled; w?: Compiled } | { ok: false; message: string };
const compiledFields = new WeakMap<CustomField, CompiledField>();

function compiledOf(f: CustomField): CompiledField {
  let c = compiledFields.get(f);
  if (!c) {
    try {
      c = f.given === "psi" ? { ok: true, psi: compile(f.psi) } : f.given === "phi" ? { ok: true, phi: compile(f.phi) } : { ok: true, u: compile(f.u), v: compile(f.v), w: compile(f.w) };
    } catch (e) {
      c = { ok: false, message: e instanceof ExprError ? e.message : String(e) };
    }
    compiledFields.set(f, c);
  }
  return c;
}

/** The expressions a typed field is made of. */
export const fieldExprs = (f: CustomField) => (f.given === "psi" ? [f.psi] : f.given === "phi" ? [f.phi] : [f.u, f.v, f.w]);

/** The first problem with a typed field, or null. */
export function fieldProblem(sys: Sys): string | null {
  for (const el of sys.elements) {
    if (el.kind !== "custom") continue;
    const c = compiledOf(el.field);
    if (!c.ok) return `${el.field.given === "velocity" ? "Velocity field" : el.field.given === "psi" ? "ψ" : "φ"}: ${c.message}`;
  }
  return null;
}

/* ---------- Velocity ---------- */

/** Pulse factor on an element's strength at time t. */
export const strength = (el: FlowElement, t: number) => (el.pulse && el.pulse.period > 0 ? 1 + el.pulse.amplitude * Math.sin((TAU * t) / el.pulse.period) : 1);

/** Step for numerical derivatives of typed fields, relative to the size of the window. */
const span = (sys: Sys) => Math.hypot(sys.window.x1 - sys.window.x0, sys.window.y1 - sys.window.y0) || 1;

function elementVelocity(el: FlowElement, x: number, y: number, z: number, t: number, h: number): Vec3 {
  const s = strength(el, t);
  switch (el.kind) {
    case "uniform": {
      const a = rad(el.angle);
      return [s * el.U * Math.cos(a), s * el.U * Math.sin(a), 0];
    }
    case "source": {
      const [dx, dy] = [x - el.x, y - el.y];
      const r2 = dx * dx + dy * dy;
      if (r2 < 1e-24) return [0, 0, 0];
      const k = (s * el.q) / (TAU * r2);
      return [k * dx, k * dy, 0];
    }
    case "vortex": {
      const [dx, dy] = [x - el.x, y - el.y];
      const r2 = dx * dx + dy * dy;
      const G = (s * el.gamma) / TAU;
      if (el.core > 0 && r2 < el.core * el.core) return [(-G * dy) / (el.core * el.core), (G * dx) / (el.core * el.core), 0]; // solid-body core
      if (r2 < 1e-24) return [0, 0, 0];
      return [(-G * dy) / r2, (G * dx) / r2, 0];
    }
    case "doublet": {
      // In the doublet's own axes (x′ along its axis) the velocity is (μ/2π)·((y′² − x′²), −2x′y′)/r⁴.
      const a = rad(el.angle);
      const [c, sn] = [Math.cos(a), Math.sin(a)];
      const [dx, dy] = [x - el.x, y - el.y];
      const [xl, yl] = [c * dx + sn * dy, -sn * dx + c * dy];
      const r2 = xl * xl + yl * yl;
      if (r2 < 1e-24) return [0, 0, 0];
      const k = (s * el.mu) / (TAU * r2 * r2);
      const [ul, vl] = [k * (yl * yl - xl * xl), k * (-2 * xl * yl)];
      return [c * ul - sn * vl, sn * ul + c * vl, 0];
    }
    case "forced":
      return [-s * el.omega * (y - el.y), s * el.omega * (x - el.x), 0];
    case "shear":
      return [s * el.k * y, 0, 0];
    case "custom": {
      const f = compiledOf(el.field);
      if (!f.ok) return [0, 0, 0];
      const at = (fn: Compiled, X = x, Y = y, Z = z) => fn({ x: X, y: Y, z: Z, t });
      // Fourth-order central difference of a typed potential along (ex, ey, ez).
      const d = (fn: Compiled, ex: number, ey: number, ez: number) =>
        (8 * (at(fn, x + ex, y + ey, z + ez) - at(fn, x - ex, y - ey, z - ez)) - (at(fn, x + 2 * ex, y + 2 * ey, z + 2 * ez) - at(fn, x - 2 * ex, y - 2 * ey, z - 2 * ez))) / (12 * h);
      if (f.psi) return [-s * d(f.psi, 0, h, 0), s * d(f.psi, h, 0, 0), 0];
      if (f.phi) return [-s * d(f.phi, h, 0, 0), -s * d(f.phi, 0, h, 0), -s * d(f.phi, 0, 0, h)];
      return [s * at(f.u!), s * at(f.v!), s * at(f.w!)];
    }
  }
}

/** Velocity (u, v, w) at a point and time. */
export function velocity(sys: Sys, x: number, y: number, z: number, t: number): Vec3 {
  const h = 1e-4 * span(sys);
  const out: Vec3 = [0, 0, 0];
  for (const el of sys.elements) {
    const [u, v, w] = elementVelocity(el, x, y, z, t, h);
    out[0] += u;
    out[1] += v;
    out[2] += w;
  }
  return out;
}

/* ---------- Stream function and velocity potential ---------- */

const GAUSS = [-0.906179845938664, -0.538469310105683, 0, 0.538469310105683, 0.906179845938664];
const GAUSS_W = [0.236926885056189, 0.478628670499366, 0.568888888888889, 0.478628670499366, 0.236926885056189];

/** ∫ f along the segment a → b (5-point Gauss–Legendre on `panels` pieces). */
function lineIntegral(a: [number, number], b: [number, number], f: (x: number, y: number) => number, panels = 24) {
  let sum = 0;
  for (let p = 0; p < panels; p++) {
    for (let g = 0; g < 5; g++) {
      const s = (p + 0.5 + GAUSS[g] / 2) / panels;
      sum += GAUSS_W[g] * f(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s);
    }
  }
  return (sum / (2 * panels)) * Math.hypot(b[0] - a[0], b[1] - a[1]);
}

/**
 * A potential of a typed velocity field by integration from the window centre along an L-shaped
 * path: dψ = v dx − u dy, dφ = −(u dx + v dy). Only meaningful when the potential exists.
 */
function integrated(sys: Sys, el: FlowElement, which: "psi" | "phi", x: number, y: number, z: number, t: number) {
  const [xr, yr] = [(sys.window.x0 + sys.window.x1) / 2, (sys.window.y0 + sys.window.y1) / 2];
  const h = 1e-4 * span(sys);
  const V = (X: number, Y: number) => elementVelocity(el, X, Y, z, t, h);
  const leg1 = lineIntegral([xr, yr], [x, yr], (X, Y) => (which === "psi" ? V(X, Y)[1] : -V(X, Y)[0])) * Math.sign(x - xr);
  const leg2 = lineIntegral([x, yr], [x, y], (X, Y) => (which === "psi" ? -V(X, Y)[0] : -V(X, Y)[1])) * Math.sign(y - yr);
  return leg1 + leg2;
}

function elementPsi(sys: Sys, el: FlowElement, x: number, y: number, t: number): number {
  const s = strength(el, t);
  const [dx, dy] = "x" in el ? [x - el.x, y - el.y] : [x, y];
  switch (el.kind) {
    case "uniform": {
      const a = rad(el.angle);
      return s * el.U * (x * Math.sin(a) - y * Math.cos(a));
    }
    case "source":
      return (-s * el.q * Math.atan2(dy, dx)) / TAU;
    case "vortex": {
      const r = Math.hypot(dx, dy);
      if (el.core > 0 && r < el.core) return ((s * el.gamma) / TAU) * ((r * r) / (2 * el.core * el.core) + Math.log(el.core) - 0.5);
      return ((s * el.gamma) / TAU) * Math.log(r);
    }
    case "doublet": {
      const a = rad(el.angle);
      const [xl, yl] = [Math.cos(a) * dx + Math.sin(a) * dy, -Math.sin(a) * dx + Math.cos(a) * dy];
      return (s * el.mu * yl) / (TAU * (xl * xl + yl * yl));
    }
    case "forced":
      return (s * el.omega * (dx * dx + dy * dy)) / 2;
    case "shear":
      return (-s * el.k * y * y) / 2;
    case "custom": {
      const f = compiledOf(el.field);
      if (!f.ok) return NaN;
      return f.psi ? s * f.psi({ x, y, z: sys.z, t }) : integrated(sys, el, "psi", x, y, sys.z, t);
    }
  }
}

function elementPhi(sys: Sys, el: FlowElement, x: number, y: number, z: number, t: number): number {
  const s = strength(el, t);
  const [dx, dy] = "x" in el ? [x - el.x, y - el.y] : [x, y];
  switch (el.kind) {
    case "uniform": {
      const a = rad(el.angle);
      return -s * el.U * (x * Math.cos(a) + y * Math.sin(a));
    }
    case "source":
      return (-s * el.q * Math.log(Math.hypot(dx, dy))) / TAU;
    case "vortex":
      return el.core > 0 ? NaN : (-s * el.gamma * Math.atan2(dy, dx)) / TAU;
    case "doublet": {
      const a = rad(el.angle);
      const [xl, yl] = [Math.cos(a) * dx + Math.sin(a) * dy, -Math.sin(a) * dx + Math.cos(a) * dy];
      return (-s * el.mu * xl) / (TAU * (xl * xl + yl * yl));
    }
    case "forced":
    case "shear":
      return NaN; // rotational: no velocity potential
    case "custom": {
      const f = compiledOf(el.field);
      if (!f.ok) return NaN;
      return f.phi ? s * f.phi({ x, y, z, t }) : integrated(sys, el, "phi", x, y, z, t);
    }
  }
}

/** Stream function ψ, or NaN where it does not exist. */
export function streamFunction(sys: Sys, x: number, y: number, t: number, exists = potentials(sys, t).psi) {
  if (!exists) return NaN;
  return sys.elements.reduce((sum, el) => sum + elementPsi(sys, el, x, y, t), 0);
}

/** Velocity potential φ, or NaN where it does not exist (rotational flow). */
export function velocityPotential(sys: Sys, x: number, y: number, z: number, t: number, exists = potentials(sys, t).phi) {
  if (!exists) return NaN;
  return sys.elements.reduce((sum, el) => sum + elementPhi(sys, el, x, y, z, t), 0);
}

/**
 * ψ or φ on a grid for the flow net (grid convention of layout/contours: x_i = x0 + i·dx).
 * Elementary flows and a typed ψ or φ are evaluated directly; a potential that has to come from
 * a typed velocity is integrated cumulatively (trapezoids) outward from the window centre, the
 * same reference the point readouts use. Null when the potential does not exist.
 */
export function potentialGrid(sys: Sys, which: "psi" | "phi", t: number, nx: number, ny: number) {
  if (!potentials(sys, t)[which]) return null;
  const { x0, x1, y0, y1 } = sys.window;
  const [dx, dy] = [(x1 - x0) / (nx - 1), (y1 - y0) / (ny - 1)];
  const X = (i: number) => x0 + i * dx;
  const Y = (j: number) => y0 + j * dy;
  const values = new Float64Array(nx * ny);
  const direct = sys.elements.filter((el) => !(el.kind === "custom" && el.field.given !== which));
  const typed = sys.elements.filter((el) => el.kind === "custom" && el.field.given !== which);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++)
      values[j * nx + i] = direct.reduce((s, el) => s + (which === "psi" ? elementPsi(sys, el, X(i), Y(j), t) : elementPhi(sys, el, X(i), Y(j), sys.z, t)), 0);
  if (typed.length) {
    const only: Sys = { ...sys, elements: typed };
    const [U, V] = [new Float64Array(nx * ny), new Float64Array(nx * ny)];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const [u, v] = velocity(only, X(i), Y(j), sys.z, t);
        [U[j * nx + i], V[j * nx + i]] = [u, v];
      }
    // dψ = v dx − u dy; dφ = −u dx − v dy.
    const [ax, ay] = which === "psi" ? [V, U.map((u) => -u)] : [U.map((u) => -u), V.map((v) => -v)];
    const [ic, jc] = [Math.round((nx - 1) / 2), Math.round((ny - 1) / 2)];
    const p = new Float64Array(nx * ny);
    p[jc * nx + ic] = typed.reduce((s, el) => s + integrated(sys, el, which, X(ic), Y(jc), sys.z, t), 0);
    for (let i = ic + 1; i < nx; i++) p[jc * nx + i] = p[jc * nx + i - 1] + ((ax[jc * nx + i - 1] + ax[jc * nx + i]) * dx) / 2;
    for (let i = ic - 1; i >= 0; i--) p[jc * nx + i] = p[jc * nx + i + 1] - ((ax[jc * nx + i + 1] + ax[jc * nx + i]) * dx) / 2;
    for (let i = 0; i < nx; i++) {
      for (let j = jc + 1; j < ny; j++) p[j * nx + i] = p[(j - 1) * nx + i] + ((ay[(j - 1) * nx + i] + ay[j * nx + i]) * dy) / 2;
      for (let j = jc - 1; j >= 0; j--) p[j * nx + i] = p[(j + 1) * nx + i] - ((ay[(j + 1) * nx + i] + ay[j * nx + i]) * dy) / 2;
    }
    for (let k = 0; k < values.length; k++) values[k] += p[k];
  }
  return { nx, ny, x0, x1, y0, y1, values };
}

/** Rotation ω_z: exact for the elementary flows, from the velocity gradient for typed fields. */
export function rotationAt(sys: Sys, x: number, y: number, t: number) {
  let w = 0;
  const typed: FlowElement[] = [];
  for (const el of sys.elements) {
    const s = strength(el, t);
    if (el.kind === "forced") w += s * el.omega;
    else if (el.kind === "shear") w -= (s * el.k) / 2;
    else if (el.kind === "vortex" && el.core > 0 && Math.hypot(x - el.x, y - el.y) < el.core) w += (s * el.gamma) / (TAU * el.core * el.core);
    else if (el.kind === "custom") typed.push(el);
  }
  if (typed.length) {
    const g = gradient({ ...sys, elements: typed }, x, y, sys.z, t);
    w += (g[1][0] - g[0][1]) / 2;
  }
  return w;
}

/* ---------- Velocity gradient and what it tells you ---------- */

export interface PointKinematics {
  V: Vec3;
  speed: number;
  psi: number; // NaN when ψ does not exist
  phi: number; // NaN when φ does not exist
  grad: Mat3; // grad[i][j] = ∂u_i/∂x_j
  divergence: number; // ∂u/∂x + ∂v/∂y + ∂w/∂z
  rotation: Vec3; // ω = ½ curl V
  linear: Vec3; // ∂u/∂x, ∂v/∂y, ∂w/∂z
  angular: Vec3; // ½(∂v/∂x + ∂u/∂y), ½(∂w/∂y + ∂v/∂z), ½(∂u/∂z + ∂w/∂x)
  local: Vec3; // ∂V/∂t
  convective: Vec3; // (V·∇)V
  acceleration: Vec3;
}

/** Velocity gradient by fourth-order central differences. */
export function gradient(sys: Sys, x: number, y: number, z: number, t: number): Mat3 {
  const H = 1e-3 * span(sys);
  const d = (ex: number, ey: number, ez: number) => {
    const V = (k: number) => velocity(sys, x + k * ex, y + k * ey, z + k * ez, t);
    const [a, b, c, e] = [V(1), V(-1), V(2), V(-2)];
    return [0, 1, 2].map((i) => (8 * (a[i] - b[i]) - (c[i] - e[i])) / (12 * H));
  };
  const [cx, cy, cz] = [d(H, 0, 0), d(0, H, 0), d(0, 0, H)];
  return [0, 1, 2].map((i) => [cx[i], cy[i], cz[i]]) as Mat3;
}

export function kinematicsAt(sys: Sys, x: number, y: number, z: number, t: number): PointKinematics {
  const V = velocity(sys, x, y, z, t);
  const g = gradient(sys, x, y, z, t);
  const ht = 1e-4 * Math.max(1, ...sys.elements.map((el) => el.pulse?.period ?? 0));
  const [a, b] = [velocity(sys, x, y, z, t + ht), velocity(sys, x, y, z, t - ht)];
  const local = [0, 1, 2].map((i) => (a[i] - b[i]) / (2 * ht)) as Vec3;
  const convective = [0, 1, 2].map((i) => V[0] * g[i][0] + V[1] * g[i][1] + V[2] * g[i][2]) as Vec3;
  const exists = potentials(sys, t);
  return {
    V,
    speed: Math.hypot(...V),
    psi: streamFunction(sys, x, y, t, exists.psi),
    phi: velocityPotential(sys, x, y, z, t, exists.phi),
    grad: g,
    divergence: g[0][0] + g[1][1] + g[2][2],
    rotation: [(g[2][1] - g[1][2]) / 2, (g[0][2] - g[2][0]) / 2, (g[1][0] - g[0][1]) / 2],
    linear: [g[0][0], g[1][1], g[2][2]],
    angular: [(g[1][0] + g[0][1]) / 2, (g[2][1] + g[1][2]) / 2, (g[0][2] + g[2][0]) / 2],
    local,
    convective,
    acceleration: [local[0] + convective[0], local[1] + convective[1], local[2] + convective[2]],
  };
}

/* ---------- What kind of flow ---------- */

const ROTATIONAL = new Set(["forced", "shear"]);

/** Points spread over the window (avoiding the exact centre, where sources and vortices often sit). */
function samples(sys: Sys, n = 7) {
  const { x0, x1, y0, y1 } = sys.window;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) pts.push([x0 + ((i + 0.37) / n) * (x1 - x0), y0 + ((j + 0.61) / n) * (y1 - y0)]);
  return pts;
}

const customs = (sys: Sys) => sys.elements.filter((el): el is Extract<FlowElement, { kind: "custom" }> => el.kind === "custom" && compiledOf(el.field).ok);

/**
 * Typed fields are checked at sample points: a stream function exists if the plane flow
 * satisfies continuity, a velocity potential if it is irrotational. Elementary flows are known.
 */
export function potentials(sys: Sys, t: number): { psi: boolean; phi: boolean } {
  const typed = customs(sys);
  const analyticPhi = sys.elements.every((el) => !ROTATIONAL.has(el.kind) && !(el.kind === "vortex" && el.core > 0));
  if (typed.length === 0) return { psi: true, phi: analyticPhi };
  const only: Sys = { ...sys, elements: typed };
  let [psi, phi] = [true, analyticPhi];
  for (const [x, y] of samples(sys, 5)) {
    const g = gradient(only, x, y, sys.z, t);
    const scale = Math.max(1e-12, ...g.flat().map(Math.abs));
    const tol = 1e-6 * scale;
    if (Math.abs(g[0][0] + g[1][1]) > tol || typed.some((el) => el.field.given === "velocity" && velocity(only, x, y, sys.z, t)[2] !== 0)) psi = false;
    if (Math.abs(g[1][0] - g[0][1]) > tol || Math.abs(g[2][1] - g[1][2]) > tol || Math.abs(g[0][2] - g[2][0]) > tol) phi = false;
  }
  return { psi, phi };
}

export const isRotational = (sys: Sys, t: number) => !potentials(sys, t).phi;

/** Largest |∇·V| relative to the velocity gradients, sampled over the window (0 when continuity holds). */
function worstDivergence(sys: Sys, t: number) {
  // Every elementary flow satisfies continuity exactly (a source only at its own point), so only
  // typed fields need checking; differencing near a doublet's 1/r² would only add noise.
  let worst = { rel: 0, x: 0, y: 0, div: 0 };
  const typed = customs(sys);
  if (typed.length === 0) return worst;
  const only: Sys = { ...sys, elements: typed };
  for (const [x, y] of samples(sys)) {
    const g = gradient(only, x, y, sys.z, t);
    const div = g[0][0] + g[1][1] + g[2][2];
    const rel = Math.abs(div) / Math.max(1e-12, ...g.flat().map(Math.abs));
    if (rel > worst.rel) worst = { rel, x, y, div };
  }
  return worst;
}

export const isUnsteady = (sys: Sys) =>
  sys.elements.some((el) => (el.pulse && el.pulse.amplitude !== 0) || (el.kind === "custom" && fieldExprs(el.field).some((s) => usesVariable(s, "t"))));

/** A typed velocity field with a w component, or a typed field that depends on z. */
export const isThreeD = (sys: Sys) =>
  customs(sys).some(
    (el) =>
      (el.field.given === "velocity" && (compiledOf(el.field) as { w: Compiled }).w({ x: 0.37, y: 0.61, z: 0.29, t: 0 }) !== 0) ||
      (el.field.given !== "psi" && fieldExprs(el.field).some((s) => usesVariable(s, "z"))),
  );

export function classifyKinematics(sys: Sys, t: number): FlowClass[] {
  const unsteady = isUnsteady(sys);
  const { psi, phi } = potentials(sys, t);
  const div = worstDivergence(sys, t);
  const ok = div.rel < 1e-6;
  const threeD = isThreeD(sys);
  const first = samples(sys, 3).map(([x, y]) => velocity(sys, x, y, sys.z, t));
  const uniform = first.every((v) => Math.hypot(v[0] - first[0][0], v[1] - first[0][1], v[2] - first[0][2]) < 1e-9 * (1 + Math.hypot(...first[0])));
  return [
    {
      pair: "Steady / unsteady",
      options: ["Steady", "Unsteady"],
      active: [unsteady ? "Unsteady" : "Steady"],
      label: unsteady ? "Unsteady" : "Steady",
      detail: unsteady ? "The field changes with time, so streamlines, pathlines and streaklines differ." : "Nothing depends on t, so streamlines, pathlines and streaklines are the same lines.",
    },
    {
      pair: "Continuity",
      options: ["Satisfied", "Violated"],
      active: [ok ? "Satisfied" : "Violated"],
      label: ok ? "Satisfied" : "Violated",
      detail: ok
        ? `∂u/∂x + ∂v/∂y${threeD ? " + ∂w/∂z" : ""} = 0 everywhere (except at sources and sinks): a possible incompressible flow.`
        : `∇·V = ${fmt(div.div)} at (${fmt(div.x)}, ${fmt(div.y)}): this is not a possible incompressible flow.`,
    },
    {
      pair: "Rotational / irrotational",
      options: ["Rotational", "Irrotational"],
      active: [phi ? "Irrotational" : "Rotational"],
      label: phi ? "Irrotational" : "Rotational",
      detail: phi ? "ω = ½(∂v/∂x − ∂u/∂y) = 0 (away from vortex centres): fluid elements do not spin." : "Somewhere ω = ½(∂v/∂x − ∂u/∂y) ≠ 0: fluid elements spin as they move.",
    },
    {
      pair: "ψ and φ",
      options: ["ψ exists", "φ exists"],
      active: [...(psi ? ["ψ exists"] : []), ...(phi ? ["φ exists"] : [])],
      label: [psi ? "ψ" : "", phi ? "φ" : ""].filter(Boolean).join(" and ") || "Neither",
      detail: `${psi ? "ψ exists because the plane flow satisfies continuity." : "No stream function: the plane flow does not satisfy continuity."} ${phi ? "φ exists because the flow is irrotational." : "No velocity potential: the flow is rotational."}`,
    },
    {
      pair: "Uniform / non-uniform",
      options: ["Uniform", "Non-uniform"],
      active: [uniform ? "Uniform" : "Non-uniform"],
      label: uniform ? "Uniform" : "Non-uniform",
      detail: uniform ? "The velocity is the same everywhere." : "The velocity changes from place to place.",
    },
    {
      pair: "1D / 2D / 3D",
      options: ["1D", "2D", "3D"],
      active: [threeD ? "3D" : uniform ? "1D" : "2D"],
      label: threeD ? "3D" : uniform ? "1D" : "2D",
      detail: threeD ? `The velocity has a w component or depends on z; the view shows the plane z = ${fmt(sys.z)}.` : "The velocity depends on x and y only (plane flow).",
    },
  ];
}

/* ---------- Loops: circulation and net outflow ---------- */

/** Points round a loop, anticlockwise, with the tangent step ds at each. */
function loopPath(loop: Loop, n = 1440): { p: [number, number]; ds: [number, number] }[] {
  if (loop.shape === "circle") {
    const R = loop.w / 2;
    return Array.from({ length: n }, (_, k) => {
      const a = (TAU * k) / n;
      return { p: [loop.x + R * Math.cos(a), loop.y + R * Math.sin(a)], ds: [(-R * Math.sin(a) * TAU) / n, (R * Math.cos(a) * TAU) / n] };
    });
  }
  const [hw, hh] = [loop.w / 2, loop.h / 2];
  const corners: [number, number][] = [
    [loop.x - hw, loop.y - hh],
    [loop.x + hw, loop.y - hh],
    [loop.x + hw, loop.y + hh],
    [loop.x - hw, loop.y + hh],
  ];
  const out: { p: [number, number]; ds: [number, number] }[] = [];
  const per = n / 4;
  for (let s = 0; s < 4; s++) {
    const [a, b] = [corners[s], corners[(s + 1) % 4]];
    for (let k = 0; k < per; k++) {
      const f = (k + 0.5) / per; // midpoint rule along each side
      out.push({ p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], ds: [(b[0] - a[0]) / per, (b[1] - a[1]) / per] });
    }
  }
  return out;
}

export const insideLoop = (loop: Loop, x: number, y: number) =>
  loop.shape === "circle" ? Math.hypot(x - loop.x, y - loop.y) < loop.w / 2 : Math.abs(x - loop.x) < loop.w / 2 && Math.abs(y - loop.y) < loop.h / 2;

export const loopArea = (loop: Loop) => (loop.shape === "circle" ? (Math.PI * loop.w * loop.w) / 4 : loop.w * loop.h);

/** Gauss–Legendre nodes and weights on [0, 1], `panels` × 5 of them. */
function gaussNodes(panels: number) {
  const out: [number, number][] = [];
  for (let p = 0; p < panels; p++) for (let g = 0; g < 5; g++) out.push([(p + 0.5 + GAUSS[g] / 2) / panels, GAUSS_W[g] / (2 * panels)]);
  return out;
}

/** ∬ f dA over a loop: Gauss–Legendre on a rectangle, polar Gauss × periodic trapezoid on a circle. */
function areaIntegral(loop: Loop, f: (x: number, y: number) => number, panels = 12) {
  const nodes = gaussNodes(panels);
  let sum = 0;
  if (loop.shape === "rectangle") {
    for (const [sx, wx] of nodes) for (const [sy, wy] of nodes) sum += wx * wy * f(loop.x + (sx - 0.5) * loop.w, loop.y + (sy - 0.5) * loop.h);
    return sum * loop.w * loop.h;
  }
  const R = loop.w / 2;
  const nTheta = 8 * panels;
  for (const [sr, wr] of nodes) {
    const r = sr * R;
    for (let k = 0; k < nTheta; k++) {
      const a = (TAU * k) / nTheta;
      sum += wr * r * f(loop.x + r * Math.cos(a), loop.y + r * Math.sin(a));
    }
  }
  return (sum * R * TAU) / nTheta;
}

export interface LoopResult {
  circulation: number; // Γ = ∮V·ds, anticlockwise
  enclosedVorticity: number; // ∬2ω dA, with point vortices counted as their Γ (Stokes)
  outflow: number; // ∮V·n ds
  enclosedSources: number; // Σq inside + ∬∇·V dA
}

export function loopIntegrals(sys: Sys, loop: Loop, t: number): LoopResult {
  let [circulation, outflow, scale] = [0, 0, 0];
  for (const { p, ds } of loopPath(loop)) {
    const [u, v] = velocity(sys, p[0], p[1], sys.z, t);
    circulation += u * ds[0] + v * ds[1];
    outflow += u * ds[1] - v * ds[0]; // outward normal for an anticlockwise loop is (ds_y, −ds_x)
    scale += Math.hypot(u, v) * Math.hypot(ds[0], ds[1]);
  }
  // What is left of a cancelling sum is quadrature noise: call it zero.
  const snap = (v: number) => (Math.abs(v) < 1e-7 * scale ? 0 : v);
  [circulation, outflow] = [snap(circulation), snap(outflow)];
  let [vort, src] = [0, 0];
  const area = loopArea(loop);
  for (const el of sys.elements) {
    const s = strength(el, t);
    if (el.kind === "source" && insideLoop(loop, el.x, el.y)) src += s * el.q;
    else if (el.kind === "vortex") {
      if (el.core > 0) vort += s * el.gamma * areaIntegral(loop, (x, y) => (Math.hypot(x - el.x, y - el.y) < el.core ? 1 : 0)) / (Math.PI * el.core * el.core);
      else if (insideLoop(loop, el.x, el.y)) vort += s * el.gamma;
    } else if (el.kind === "forced") vort += 2 * s * el.omega * area;
    else if (el.kind === "shear") vort += -s * el.k * area;
    else if (el.kind === "custom") {
      const only: Sys = { ...sys, elements: [el] };
      vort += areaIntegral(loop, (x, y) => {
        const g = gradient(only, x, y, sys.z, t);
        return g[1][0] - g[0][1];
      }, 6);
      src += areaIntegral(loop, (x, y) => {
        const g = gradient(only, x, y, sys.z, t);
        return g[0][0] + g[1][1];
      }, 6);
    }
  }
  return { circulation, enclosedVorticity: vort, outflow, enclosedSources: src };
}

/* ---------- Stagnation points ---------- */

/** Points where V = 0, found from a coarse grid and polished by Newton's method. */
export function stagnationPoints(sys: Sys, t: number): { x: number; y: number }[] {
  const { x0, x1, y0, y1 } = sys.window;
  const [nx, ny] = [48, 32];
  const L = span(sys);
  const speedAt = (x: number, y: number) => Math.hypot(...velocity(sys, x, y, sys.z, t));
  const grid = Array.from({ length: nx * ny }, (_, k) => speedAt(x0 + ((k % nx) + 0.5) * ((x1 - x0) / nx), y0 + (Math.floor(k / nx) + 0.5) * ((y1 - y0) / ny)));
  const typical = [...grid].sort((a, b) => a - b)[Math.floor(grid.length / 2)] || 1;
  const found: { x: number; y: number }[] = [];
  const singular = sys.elements.filter((el) => (el.kind === "source" || el.kind === "doublet" || (el.kind === "vortex" && el.core === 0)) && "x" in el) as { x: number; y: number }[];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const s = grid[j * nx + i];
      let minimum = true;
      for (let dj = -1; dj <= 1 && minimum; dj++)
        for (let di = -1; di <= 1; di++) {
          const [a, b] = [i + di, j + dj];
          if ((di || dj) && a >= 0 && a < nx && b >= 0 && b < ny && grid[b * nx + a] < s) minimum = false;
        }
      if (!minimum) continue;
      let [x, y] = [x0 + (i + 0.5) * ((x1 - x0) / nx), y0 + (j + 0.5) * ((y1 - y0) / ny)];
      for (let it = 0; it < 30; it++) {
        const [u, v] = velocity(sys, x, y, sys.z, t);
        const g = gradient(sys, x, y, sys.z, t);
        const det = g[0][0] * g[1][1] - g[0][1] * g[1][0];
        if (Math.abs(det) < 1e-300) break;
        const [ddx, ddy] = [(g[1][1] * u - g[0][1] * v) / det, (-g[1][0] * u + g[0][0] * v) / det];
        x -= ddx;
        y -= ddy;
        if (Math.hypot(ddx, ddy) < 1e-12 * L) break;
      }
      if (!(x >= x0 && x <= x1 && y >= y0 && y <= y1) || speedAt(x, y) > 1e-7 * typical) continue;
      if (singular.some((p) => Math.hypot(x - p.x, y - p.y) < 1e-3 * L)) continue;
      if (!found.some((p) => Math.hypot(p.x - x, p.y - y) < 1e-3 * L)) found.push({ x, y });
    }
  }
  return found;
}
