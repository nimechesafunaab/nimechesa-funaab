import { describe, expect, it } from "vitest";
import type { Anchor, Damper, HarmonicForce, Mass, Spring, VibrationSystem } from "@/types/vibration";
import {
  advance,
  assemble,
  energy,
  initialState,
  maxStep,
  modal,
  steadyStateAmplitude,
} from "./vibration";

const at = { x: 0, y: 0 };
const mass = (id: string, m: number, x0 = 0, v0 = 0): Mass => ({ id, label: id, m, x0, v0, pos: at });
const wall = (id: string): Anchor => ({ id, pos: at });
const spring = (id: string, a: string, b: string, k: number): Spring => ({ id, label: id, k, a, b });
const damper = (id: string, a: string, b: string, c: number): Damper => ({ id, label: id, c, a, b });
const force = (massId: string, F0: number, omega: number): HarmonicForce => ({
  id: "F1",
  label: "F1",
  massId,
  F0,
  omega,
});
const system = (parts: Partial<VibrationSystem>): VibrationSystem => ({
  masses: [],
  anchors: [],
  springs: [],
  dampers: [],
  forces: [],
  ...parts,
});

// wall –k– m1 –k– m2 –k– wall, all masses m and springs k
const twoDofFixedFixed = (m: number, k: number) =>
  system({
    masses: [mass("m1", m), mass("m2", m)],
    anchors: [wall("L"), wall("R")],
    springs: [spring("k1", "L", "m1", k), spring("k2", "m1", "m2", k), spring("k3", "m2", "R", k)],
  });

// wall –k– m1 –k– m2 – … –k– mn (free end)
const fixedFreeChain = (n: number, m: number, k: number) =>
  system({
    masses: Array.from({ length: n }, (_, i) => mass(`m${i + 1}`, m)),
    anchors: [wall("W")],
    springs: Array.from({ length: n }, (_, i) =>
      spring(`k${i + 1}`, i === 0 ? "W" : `m${i}`, `m${i + 1}`, k),
    ),
  });

const ratio = (shape: number[], i: number) => shape[i] / shape[0];

describe("assemble", () => {
  it("builds M and K for wall–k1–m1–k2–m2–k3–wall", () => {
    const sys = system({
      masses: [mass("m1", 2), mass("m2", 3)],
      anchors: [wall("L"), wall("R")],
      springs: [spring("k1", "L", "m1", 100), spring("k2", "m1", "m2", 200), spring("k3", "m2", "R", 300)],
    });
    const { M, K, C } = assemble(sys);
    expect(M).toEqual([
      [2, 0],
      [0, 3],
    ]);
    expect(K).toEqual([
      [300, -200],
      [-200, 500],
    ]);
    expect(C).toEqual([
      [0, 0],
      [0, 0],
    ]);
  });
});

describe("modal analysis (textbook cases)", () => {
  it("1-DOF: ωn = √(k/m), ζ = c / 2√(km)", () => {
    const sys = system({
      masses: [mass("m1", 4)],
      anchors: [wall("W")],
      springs: [spring("k1", "W", "m1", 100)],
      dampers: [damper("c1", "W", "m1", 4)],
    });
    const [mode] = modal(assemble(sys)).modes;
    expect(mode.omega).toBeCloseTo(5, 10);
    expect(mode.fHz).toBeCloseTo(5 / (2 * Math.PI), 10);
    expect(mode.zeta).toBeCloseTo(0.1, 10);
  });

  it("2-DOF fixed–fixed, equal m and k: ω = √(k/m), √(3k/m), shapes [1, 1] and [1, −1]", () => {
    const [m1, m2] = modal(assemble(twoDofFixedFixed(4, 100))).modes;
    expect(m1.omega).toBeCloseTo(5, 10);
    expect(m2.omega).toBeCloseTo(Math.sqrt(300 / 4), 10);
    expect(ratio(m1.shape, 1)).toBeCloseTo(1, 10);
    expect(ratio(m2.shape, 1)).toBeCloseTo(-1, 10);
  });

  it("2-DOF fixed–free chain: ω = 0.618 and 1.618 √(k/m) (golden ratio)", () => {
    const [m1, m2] = modal(assemble(fixedFreeChain(2, 1, 1))).modes;
    expect(m1.omega).toBeCloseTo((Math.sqrt(5) - 1) / 2, 10);
    expect(m2.omega).toBeCloseTo((Math.sqrt(5) + 1) / 2, 10);
    expect(ratio(m1.shape, 1)).toBeCloseTo(1.618034, 5);
    expect(ratio(m2.shape, 1)).toBeCloseTo(-0.618034, 5);
  });

  it("2-DOF unequal masses (m1 = 2m, m2 = m, k1 = k2 = k): ω² = (1 ∓ 1/√2) k/m", () => {
    const sys = system({
      masses: [mass("m1", 2), mass("m2", 1)],
      anchors: [wall("W")],
      springs: [spring("k1", "W", "m1", 1), spring("k2", "m1", "m2", 1)],
    });
    const [m1, m2] = modal(assemble(sys)).modes;
    expect(m1.omega ** 2).toBeCloseTo(1 - Math.SQRT1_2, 10);
    expect(m2.omega ** 2).toBeCloseTo(1 + Math.SQRT1_2, 10);
    expect(ratio(m1.shape, 1)).toBeCloseTo(Math.SQRT2, 8);
    expect(ratio(m2.shape, 1)).toBeCloseTo(-Math.SQRT2, 8);
  });

  it("3-DOF fixed–free chain: ω² = 0.198, 1.555, 3.247 k/m", () => {
    const modes = modal(assemble(fixedFreeChain(3, 1, 1))).modes;
    const expected = [1, 3, 5].map((j) => 2 - 2 * Math.cos((j * Math.PI) / 7)); // 2 − 2cos((2j−1)π/(2n+1))
    modes.forEach((md, i) => expect(md.omega ** 2).toBeCloseTo(expected[i], 10));
    expect(expected.map((v) => +v.toFixed(3))).toEqual([0.198, 1.555, 3.247]);
  });

  it("free–free 2-mass system has a rigid-body mode ω = 0 and ω = √(k(m1+m2)/(m1·m2))", () => {
    const sys = system({
      masses: [mass("m1", 1), mass("m2", 3)],
      springs: [spring("k1", "m1", "m2", 12)],
    });
    const [rigid, elastic] = modal(assemble(sys)).modes;
    expect(rigid.omega).toBe(0);
    expect(ratio(rigid.shape, 1)).toBeCloseTo(1, 8);
    expect(elastic.omega).toBeCloseTo(Math.sqrt((12 * 4) / 3), 10);
    expect(ratio(elastic.shape, 1)).toBeCloseTo(-1 / 3, 8); // centre of mass stays still
  });

  it("proportional damping (c = βk): ζ_i = βω_i / 2 and flagged exact", () => {
    const beta = 0.01;
    const sys = twoDofFixedFixed(4, 100);
    sys.dampers = sys.springs.map((s, i) => damper(`c${i + 1}`, s.a, s.b, beta * s.k));
    const result = modal(assemble(sys));
    expect(result.proportional).toBe(true);
    result.modes.forEach((md) => expect(md.zeta).toBeCloseTo((beta * md.omega) / 2, 10));
  });

  it("non-proportional damping is flagged", () => {
    const sys = twoDofFixedFixed(4, 100);
    sys.dampers = [damper("c1", "L", "m1", 5)];
    expect(modal(assemble(sys)).proportional).toBe(false);
  });
});

describe("forced response", () => {
  const oneDof = (omega: number, c = 4) =>
    system({
      masses: [mass("m1", 4)],
      anchors: [wall("W")],
      springs: [spring("k1", "W", "m1", 100)],
      dampers: c > 0 ? [damper("c1", "W", "m1", c)] : [],
      forces: [force("m1", 1, omega)],
    });

  it("1-DOF amplitude X = (F0/k) / √((1−r²)² + (2ζr)²) for r = 0.5, 1, 2", () => {
    for (const r of [0.5, 1, 2]) {
      const sys = oneDof(5 * r);
      const [X] = steadyStateAmplitude(assemble(sys), sys.forces[0]);
      const expected = 1 / 100 / Math.sqrt((1 - r * r) ** 2 + (2 * 0.1 * r) ** 2);
      expect(X).toBeCloseTo(expected, 12);
    }
  });

  it("undamped resonance gives an infinite amplitude", () => {
    const sys = oneDof(5, 0);
    expect(steadyStateAmplitude(assemble(sys), sys.forces[0])).toEqual([Infinity]);
  });

  it("undamped vibration absorber tuned to ω = √(k2/m2): X1 = 0, X2 = F0/k2", () => {
    const sys = system({
      masses: [mass("m1", 10), mass("m2", 1)],
      anchors: [wall("W")],
      springs: [spring("k1", "W", "m1", 1000), spring("k2", "m1", "m2", 400)],
      forces: [force("m1", 2, 20)],
    });
    const [X1, X2] = steadyStateAmplitude(assemble(sys), sys.forces[0]);
    expect(X1).toBeCloseTo(0, 12);
    expect(X2).toBeCloseTo(2 / 400, 12);
  });
});

describe("RK4 time integration", () => {
  it("1-DOF free damped response matches the exact solution", () => {
    const sys = system({
      masses: [mass("m1", 4, 0.05, 0)],
      anchors: [wall("W")],
      springs: [spring("k1", "W", "m1", 100)],
      dampers: [damper("c1", "W", "m1", 4)],
    });
    const mats = assemble(sys);
    const h = maxStep(mats, modal(mats), []);
    const wn = 5;
    const zeta = 0.1;
    const wd = wn * Math.sqrt(1 - zeta * zeta);
    const exact = (t: number) =>
      Math.exp(-zeta * wn * t) * (0.05 * Math.cos(wd * t) + ((zeta * wn * 0.05) / wd) * Math.sin(wd * t));

    let s = initialState(sys);
    for (const t of [0.5, 1, 2, 4]) {
      s = advance(mats, [], s, t - s.t, h);
      expect(s.x[0]).toBeCloseTo(exact(t), 7);
    }
  });

  it("undamped 2-DOF conserves energy within 0.1% over 100 periods", () => {
    const sys = twoDofFixedFixed(4, 100);
    sys.masses[0].x0 = 0.05;
    const mats = assemble(sys);
    const result = modal(mats);
    const s0 = initialState(sys);
    const T = (2 * Math.PI) / result.modes[0].omega;
    const s = advance(mats, [], s0, 100 * T, maxStep(mats, result, []));
    const e0 = energy(mats, s0).total;
    expect(Math.abs(energy(mats, s).total - e0) / e0).toBeLessThan(1e-3);
  });

  it("forced 1-DOF at resonance settles to the steady-state amplitude", () => {
    const sys = system({
      masses: [mass("m1", 4)],
      anchors: [wall("W")],
      springs: [spring("k1", "W", "m1", 100)],
      dampers: [damper("c1", "W", "m1", 4)],
      forces: [force("m1", 1, 5)],
    });
    const mats = assemble(sys);
    const h = maxStep(mats, modal(mats), sys.forces);
    let s = advance(mats, sys.forces, initialState(sys), 40, h); // transient decays as e^(−ζωn·t) = e^(−20)
    let peak = 0;
    while (s.t < 43) {
      s = advance(mats, sys.forces, s, h, h);
      peak = Math.max(peak, Math.abs(s.x[0]));
    }
    expect(peak).toBeCloseTo(0.05, 3); // (F0/k) / 2ζ = 0.01 / 0.2
  });
});
