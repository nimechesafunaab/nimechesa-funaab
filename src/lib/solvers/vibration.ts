import { EigenvalueDecomposition, Matrix, solve } from "ml-matrix";
import type { HarmonicForce, Id, VibrationSystem } from "@/types/vibration";

// Pure solver for a 1-D lumped mass–spring–damper system:
//   M ẍ + C ẋ + K x = F(t),   F_i(t) = Σ F0·sin(ω·t) over the forces on mass i.

export interface Matrices {
  dofs: Id[]; // mass ids; dofs[i] is the mass for row/column i
  M: number[][];
  K: number[][];
  C: number[][];
}

export interface Mode {
  omega: number; // undamped natural frequency, rad/s (0 for a rigid-body mode)
  fHz: number;
  zeta: number; // modal damping ratio, exact only when damping is proportional
  shape: number[]; // scaled so the largest component is +1
}

export interface ModalResult {
  modes: Mode[]; // ascending ω
  proportional: boolean; // ΦᵀCΦ is diagonal, so the modal ζ values are exact
}

export interface SimState {
  t: number;
  x: number[];
  v: number[];
}

const zeros = (n: number) => Array.from({ length: n }, () => new Array<number>(n).fill(0));

export function assemble(sys: VibrationSystem): Matrices {
  const dofs = sys.masses.map((m) => m.id);
  const index = new Map(dofs.map((id, i) => [id, i]));
  const n = dofs.length;
  const M = zeros(n);
  const K = zeros(n);
  const C = zeros(n);
  sys.masses.forEach((m, i) => (M[i][i] = m.m));
  for (const s of sys.springs) addLink(K, index.get(s.a), index.get(s.b), s.k);
  for (const d of sys.dampers) addLink(C, index.get(d.a), index.get(d.b), d.c);
  return { dofs, M, K, C };
}

// Adds a two-node element [[v, −v], [−v, v]]. An undefined index is an anchor (x ≡ 0),
// so its row and column drop out.
function addLink(A: number[][], i: number | undefined, j: number | undefined, v: number) {
  if (i !== undefined) A[i][i] += v;
  if (j !== undefined) A[j][j] += v;
  if (i !== undefined && j !== undefined) {
    A[i][j] -= v;
    A[j][i] -= v;
  }
}

const quad = (A: number[][], a: number[], b: number[]) =>
  a.reduce((sum, ai, i) => sum + ai * A[i].reduce((s, Aij, j) => s + Aij * b[j], 0), 0);

/** Undamped modes from det(K − ω²M) = 0, plus modal damping ratios. */
export function modal({ M, K, C }: Matrices): ModalResult {
  const n = M.length;
  if (n === 0) return { modes: [], proportional: true };

  // M is diagonal, so A = M^-½ K M^-½ is symmetric with eigenvalues ω² and eigenvectors q = M^½ φ.
  const s = M.map((row, i) => 1 / Math.sqrt(row[i]));
  const A = K.map((row, i) => row.map((k, j) => s[i] * k * s[j]));
  const eig = new EigenvalueDecomposition(new Matrix(A), { assumeSymmetric: true });
  const lambdas = eig.realEigenvalues;
  const Q = eig.eigenvectorMatrix;
  const lambdaMax = Math.max(...lambdas.map(Math.abs));

  // φ = M^-½ q is mass-normalised (φᵀMφ = 1), so ζ = φᵀCφ / 2ω.
  const phis = lambdas.map((_, c) => s.map((si, i) => si * Q.get(i, c)));
  const modes = lambdas.map((lambda, c) => {
    const isRigid = lambda <= 1e-10 * lambdaMax; // rigid-body mode, ω² is round-off
    const omega = isRigid ? 0 : Math.sqrt(lambda);
    const zeta = omega > 0 ? quad(C, phis[c], phis[c]) / (2 * omega) : 0;
    return { omega, fHz: omega / (2 * Math.PI), zeta, shape: scaleToUnit(phis[c]) };
  });

  // Damping is proportional (classical) when the modes also uncouple C.
  const cScale = Math.max(...phis.map((p) => Math.abs(quad(C, p, p))));
  let proportional = true;
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      if (Math.abs(quad(C, phis[a], phis[b])) > 1e-9 * cScale) proportional = false;
    }
  }

  const order = modes.map((_, i) => i).sort((a, b) => modes[a].omega - modes[b].omega);
  return { modes: order.map((i) => modes[i]), proportional };
}

function scaleToUnit(v: number[]): number[] {
  const big = v.reduce((best, vi) => (Math.abs(vi) > Math.abs(best) ? vi : best), 0);
  return big === 0 ? v : v.map((vi) => vi / big);
}

/**
 * Steady-state amplitude |X_i| of every DOF under one harmonic force.
 * Solves (K − ω²M + iωC) X = F0·e_j in real form [[D, −ωC], [ωC, D]] [Xr; Xi] = [F; 0].
 * Returns Infinity at an undamped resonance.
 */
export function steadyStateAmplitude({ dofs, M, K, C }: Matrices, force: HarmonicForce): number[] {
  const n = dofs.length;
  const j = dofs.indexOf(force.massId);
  if (j < 0) return new Array<number>(n).fill(0);

  const w = force.omega;
  const A = zeros(2 * n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n; k++) {
      const D = K[i][k] - w * w * M[i][k];
      A[i][k] = D;
      A[n + i][n + k] = D;
      A[i][n + k] = -w * C[i][k];
      A[n + i][k] = w * C[i][k];
    }
  }
  const b = new Array<number>(2 * n).fill(0);
  b[j] = force.F0;

  try {
    const X = solve(new Matrix(A), Matrix.columnVector(b)).to1DArray();
    const amp = Array.from({ length: n }, (_, i) => Math.hypot(X[i], X[n + i]));
    return amp.every(Number.isFinite) ? amp : new Array<number>(n).fill(Infinity);
  } catch {
    return new Array<number>(n).fill(Infinity); // singular: undamped resonance
  }
}

export function initialState(sys: VibrationSystem): SimState {
  return { t: 0, x: sys.masses.map((m) => m.x0), v: sys.masses.map((m) => m.v0) };
}

export function forceVector(dofs: Id[], forces: HarmonicForce[], t: number): number[] {
  const F = new Array<number>(dofs.length).fill(0);
  for (const f of forces) {
    const i = dofs.indexOf(f.massId);
    if (i >= 0) F[i] += f.F0 * Math.sin(f.omega * t);
  }
  return F;
}

// ẍ = M⁻¹ (F − Cẋ − Kx), with M diagonal.
function acceleration(m: Matrices, forces: HarmonicForce[], t: number, x: number[], v: number[]) {
  const F = forceVector(m.dofs, forces, t);
  return F.map((Fi, i) => {
    let r = Fi;
    for (let j = 0; j < x.length; j++) r -= m.C[i][j] * v[j] + m.K[i][j] * x[j];
    return r / m.M[i][i];
  });
}

const axpy = (a: number[], b: number[], h: number) => a.map((ai, i) => ai + h * b[i]);

/** One classical Runge–Kutta (RK4) step of size dt. */
export function rk4Step(m: Matrices, forces: HarmonicForce[], s: SimState, dt: number): SimState {
  const { t, x, v } = s;
  const a1 = acceleration(m, forces, t, x, v);
  const x2 = axpy(x, v, dt / 2);
  const v2 = axpy(v, a1, dt / 2);
  const a2 = acceleration(m, forces, t + dt / 2, x2, v2);
  const x3 = axpy(x, v2, dt / 2);
  const v3 = axpy(v, a2, dt / 2);
  const a3 = acceleration(m, forces, t + dt / 2, x3, v3);
  const x4 = axpy(x, v3, dt);
  const v4 = axpy(v, a3, dt);
  const a4 = acceleration(m, forces, t + dt, x4, v4);
  return {
    t: t + dt,
    x: x.map((xi, i) => xi + (dt / 6) * (v[i] + 2 * v2[i] + 2 * v3[i] + v4[i])),
    v: v.map((vi, i) => vi + (dt / 6) * (a1[i] + 2 * a2[i] + 2 * a3[i] + a4[i])),
  };
}

/**
 * Largest step that keeps 100 steps per period of the fastest mode or forcing,
 * and keeps h·(c/m) ≤ 1 so heavily damped systems stay stable.
 */
export function maxStep(m: Matrices, result: ModalResult, forces: HarmonicForce[]): number {
  const wMax = Math.max(1e-3, ...result.modes.map((md) => md.omega), ...forces.map((f) => f.omega));
  const dampRate = Math.max(
    0,
    ...m.C.map((row, i) => row.reduce((s, c) => s + Math.abs(c), 0) / m.M[i][i]),
  );
  const h = (2 * Math.PI) / (100 * wMax);
  return dampRate > 0 ? Math.min(h, 1 / dampRate) : h;
}

/** Advances by `duration` in equal RK4 steps no larger than hMax. */
export function advance(
  m: Matrices,
  forces: HarmonicForce[],
  s: SimState,
  duration: number,
  hMax: number,
): SimState {
  const steps = Math.max(1, Math.ceil(duration / hMax));
  const h = duration / steps;
  let next = s;
  for (let i = 0; i < steps; i++) next = rk4Step(m, forces, next, h);
  return next;
}

export function energy(m: Matrices, s: SimState) {
  const kinetic = 0.5 * s.v.reduce((sum, vi, i) => sum + m.M[i][i] * vi * vi, 0);
  const potential = 0.5 * quad(m.K, s.x, s.x);
  return { kinetic, potential, total: kinetic + potential };
}
