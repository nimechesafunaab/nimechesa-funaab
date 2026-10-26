import { describe, expect, it } from "vitest";
import type { BeamSystem, DistributedLoad, MomentLoad, PointLoad, Support, SupportKind } from "@/types/beam";
import { deflectionAt, internalForces, solveBeam, type BeamSolution } from "./beam";

// Steel, 100 × 200 mm rectangle: EI = 200e9 × 6.667e-5 = 1.333e7 N·m².
const E = 200e9;
const EI = E * ((0.1 * 0.2 ** 3) / 12);

const support = (label: string, kind: SupportKind, x: number): Support => ({ id: label, label, kind, x });
const point = (x: number, P: number): PointLoad => ({ id: `P@${x}`, label: "P1", x, P });
const moment = (x: number, M: number): MomentLoad => ({ id: `M@${x}`, label: "M1", x, M });
const udl = (x1: number, x2: number, w1: number, w2 = w1): DistributedLoad => ({ id: `w@${x1}`, label: "w1", x1, x2, w1, w2 });

function beam(length: number, parts: Partial<BeamSystem>): BeamSystem {
  return {
    length,
    E,
    sigmaY: 250e6,
    section: { kind: "rect", b: 0.1, h: 0.2 },
    supports: [],
    pointLoads: [],
    moments: [],
    distributed: [],
    ...parts,
  };
}

function solved(sys: BeamSystem): BeamSolution {
  const r = solveBeam(sys);
  if (!r.stable) throw new Error(r.message);
  return r;
}

const reaction = (sol: BeamSolution, id: string) => sol.reactions.find((r) => r.supportId === id)!;
const rel = (actual: number, expected: number) => Math.abs(actual - expected) / Math.abs(expected);
// Reactions come from K·u − F, so round-off is relative (about 1e-10 here).
const near = (actual: number, expected: number) => expect(rel(actual, expected)).toBeLessThan(1e-8);
const simplySupported = (L: number) => [support("A", "pin", 0), support("B", "roller", L)];

describe("statically determinate beams (textbook cases)", () => {
  it("simply supported, central point load: R = P/2, Mmax = PL/4, vmax = PL³/48EI", () => {
    const [L, P] = [6, 20e3];
    const sys = beam(L, { supports: simplySupported(L), pointLoads: [point(3, P)] });
    const sol = solved(sys);
    near(reaction(sol, "A").F, P / 2);
    near(reaction(sol, "B").F, P / 2);
    near(sol.maxSagging!.value, (P * L) / 4);
    expect(sol.maxSagging!.x).toBeCloseTo(3, 9);
    expect(rel(sol.maxDeflection.value, -(P * L ** 3) / (48 * EI))).toBeLessThan(1e-8);
    expect(sol.maxDeflection.x).toBeCloseTo(3, 6);
    near(Math.abs(sol.maxShear.value), P / 2);
    expect(sol.indeterminacy).toBe(0);
  });

  it("simply supported, off-centre point load: Mmax = Pab/L under the load", () => {
    const [L, P, a] = [6, 12e3, 2];
    const sol = solved(beam(L, { supports: simplySupported(L), pointLoads: [point(a, P)] }));
    near(reaction(sol, "A").F, (P * (L - a)) / L);
    near(sol.maxSagging!.value, (P * a * (L - a)) / L);
    expect(sol.maxSagging!.x).toBeCloseTo(a, 9);
  });

  it("simply supported, uniform load: Mmax = wL²/8, vmax = 5wL⁴/384EI", () => {
    const [L, w] = [6, 10e3];
    const sol = solved(beam(L, { supports: simplySupported(L), distributed: [udl(0, L, w)] }));
    near(reaction(sol, "A").F, (w * L) / 2);
    near(sol.maxSagging!.value, (w * L ** 2) / 8);
    expect(sol.maxSagging!.x).toBeCloseTo(L / 2, 6);
    expect(rel(sol.maxDeflection.value, -(5 * w * L ** 4) / (384 * EI))).toBeLessThan(1e-8);
  });

  it("simply supported, triangular load (0 → w0): R = w0L/6, w0L/3; Mmax = w0L²/9√3 at L/√3", () => {
    const [L, w0] = [6, 9e3];
    const sol = solved(beam(L, { supports: simplySupported(L), distributed: [udl(0, L, 0, w0)] }));
    near(reaction(sol, "A").F, (w0 * L) / 6);
    near(reaction(sol, "B").F, (w0 * L) / 3);
    near(sol.maxSagging!.value, (w0 * L ** 2) / (9 * Math.sqrt(3)));
    expect(sol.maxSagging!.x).toBeCloseTo(L / Math.sqrt(3), 6);
  });

  it("simply supported, CCW couple M0 at midspan: R = ±M0/L and M jumps by −M0", () => {
    const [L, M0] = [6, 12e3];
    const sys = beam(L, { supports: simplySupported(L), moments: [moment(3, M0)] });
    const sol = solved(sys);
    near(reaction(sol, "A").F, M0 / L);
    near(reaction(sol, "B").F, -M0 / L);
    near(internalForces(sys, sol.reactions, 3, false).M, M0 / 2);
    near(internalForces(sys, sol.reactions, 3, true).M, -M0 / 2);
  });

  it("cantilever, end load: R = P, M_A = PL, v = PL³/3EI, θ = PL²/2EI", () => {
    const [L, P] = [3, 10e3];
    const sol = solved(beam(L, { supports: [support("A", "fixed", 0)], pointLoads: [point(L, P)] }));
    near(reaction(sol, "A").F, P);
    near(reaction(sol, "A").M, P * L); // wall turns the beam counter-clockwise
    near(sol.maxHogging!.value, -P * L);
    expect(sol.maxHogging!.x).toBeCloseTo(0, 9);
    expect(rel(sol.maxDeflection.value, -(P * L ** 3) / (3 * EI))).toBeLessThan(1e-8);
    expect(rel(deflectionAt(sol, L).theta, -(P * L ** 2) / (2 * EI))).toBeLessThan(1e-8);
  });

  it("cantilever, uniform load: v = wL⁴/8EI, M_A = wL²/2", () => {
    const [L, w] = [3, 5e3];
    const sol = solved(beam(L, { supports: [support("A", "fixed", 0)], distributed: [udl(0, L, w)] }));
    near(reaction(sol, "A").M, (w * L ** 2) / 2);
    expect(rel(sol.maxDeflection.value, -(w * L ** 4) / (8 * EI))).toBeLessThan(1e-8);
  });

  it("overhanging beam: reactions from statics and M at the support = −P·overhang", () => {
    // A (pin) at 0, B (roller) at 6, UDL 5 kN/m on 0–6, P = 10 kN at the tip x = 8.
    const sys = beam(8, {
      supports: simplySupported(6),
      distributed: [udl(0, 6, 5e3)],
      pointLoads: [point(8, 10e3)],
    });
    const sol = solved(sys);
    near(reaction(sol, "B").F, (30e3 * 3 + 10e3 * 8) / 6);
    near(reaction(sol, "A").F, 40e3 - (30e3 * 3 + 10e3 * 8) / 6);
    near(sol.maxHogging!.value, -20e3);
    expect(sol.maxHogging!.x).toBeCloseTo(6, 9);
  });

  it("diagrams close: V and M return to zero just past the right end", () => {
    const sys = beam(8, {
      supports: simplySupported(6),
      distributed: [udl(1, 5, 2e3, 7e3)],
      pointLoads: [point(8, 3e3), point(2.5, 4e3)],
      moments: [moment(4, -5e3)],
    });
    const { diagram } = solved(sys);
    const scale = 1e4; // loads are of order 10 kN
    expect(Math.abs(diagram.V.at(-1)!)).toBeLessThan(1e-6 * scale);
    expect(Math.abs(diagram.M.at(-1)!)).toBeLessThan(1e-6 * scale);
  });
});

describe("statically indeterminate beams (textbook cases)", () => {
  it("propped cantilever, uniform load: R_B = 3wL/8, M_A = −wL²/8, Mmax = 9wL²/128 at 5L/8", () => {
    const [L, w] = [6, 10e3];
    const sol = solved(
      beam(L, { supports: [support("A", "fixed", 0), support("B", "roller", L)], distributed: [udl(0, L, w)] }),
    );
    expect(sol.indeterminacy).toBe(1);
    near(reaction(sol, "B").F, (3 * w * L) / 8);
    near(sol.maxHogging!.value, -(w * L ** 2) / 8);
    near(sol.maxSagging!.value, (9 * w * L ** 2) / 128);
    expect(sol.maxSagging!.x).toBeCloseTo((5 * L) / 8, 6);
  });

  it("fixed–fixed, central point load: M_end = −PL/8, M_mid = PL/8, v = PL³/192EI", () => {
    const [L, P] = [6, 20e3];
    const sol = solved(
      beam(L, { supports: [support("A", "fixed", 0), support("B", "fixed", L)], pointLoads: [point(3, P)] }),
    );
    expect(sol.indeterminacy).toBe(2);
    near(sol.maxHogging!.value, -(P * L) / 8);
    near(sol.maxSagging!.value, (P * L) / 8);
    expect(rel(sol.maxDeflection.value, -(P * L ** 3) / (192 * EI))).toBeLessThan(1e-8);
  });

  it("two equal spans, uniform load: middle reaction 10wL/8, ends 3wL/8, M over middle = −wL²/8", () => {
    const [L, w] = [6, 10e3];
    const sol = solved(
      beam(2 * L, {
        supports: [support("A", "pin", 0), support("B", "roller", L), support("C", "roller", 2 * L)],
        distributed: [udl(0, 2 * L, w)],
      }),
    );
    expect(sol.indeterminacy).toBe(1);
    near(reaction(sol, "B").F, (10 * w * L) / 8);
    near(reaction(sol, "A").F, (3 * w * L) / 8);
    near(sol.maxHogging!.value, -(w * L ** 2) / 8);
    expect(sol.maxHogging!.x).toBeCloseTo(L, 9);
  });
});

describe("stability, stress and safety factor", () => {
  it("flags mechanisms", () => {
    expect(solveBeam(beam(6, {})).stable).toBe(false);
    expect(solveBeam(beam(6, { supports: [support("A", "roller", 2)] })).stable).toBe(false);
    expect(solveBeam(beam(6, { supports: [support("A", "pin", 2), support("B", "roller", 2)] })).stable).toBe(false);
    expect(solveBeam(beam(6, { supports: [support("A", "fixed", 0)] })).stable).toBe(true);
  });

  it("σmax = Mc/I and n = σy/σmax", () => {
    const sol = solved(beam(6, { supports: simplySupported(6), pointLoads: [point(3, 20e3)] }));
    const sigma = (30e3 * 0.1) / ((0.1 * 0.2 ** 3) / 12); // 45 MPa
    near(sol.sigmaMax, sigma);
    near(sol.safetyFactor, 250e6 / sigma);
  });
});

describe("extremes", () => {
  it("resolve ties to the first occurrence (constant shear, symmetric spans)", () => {
    const ss = solved(beam(6, { supports: simplySupported(6), pointLoads: [point(3, 20e3)] }));
    expect(ss.maxShear.x).toBe(0);
    const twoSpan = solved(
      beam(12, {
        supports: [support("A", "pin", 0), support("B", "roller", 6), support("C", "roller", 12)],
        distributed: [udl(0, 12, 10e3)],
      }),
    );
    expect(twoSpan.maxDeflection.x).toBeLessThan(6); // the left span wins the tie
  });
});
