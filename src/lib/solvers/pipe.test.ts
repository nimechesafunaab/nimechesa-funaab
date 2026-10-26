import { describe, expect, it } from "vitest";
import type { Fluid, MinorLoss, Pipe, PipeNode, PipeSystem, Pump } from "@/types/pipe";
import { G, frictionFactor } from "./friction";
import { pumpHead, solvePipeSystem, systemCurve, type PipeSolution } from "./pipe";

const water: Fluid = { name: "Water", rho: 998, mu: 1.002e-3 };
const oil: Fluid = { name: "SAE 30 oil", rho: 891, mu: 0.29 };

const reservoir = (id: string, z: number): PipeNode => ({ id, label: id, kind: "reservoir", x: 0, z });
const outlet = (id: string, z: number): PipeNode => ({ id, label: id, kind: "outlet", x: 0, z });
const junction = (id: string, z: number, demand = 0): PipeNode => ({ id, label: id, kind: "junction", x: 0, z, demand });
const pipe = (id: string, a: string, b: string, L: number, D: number, extra: Partial<Pipe> = {}): Pipe => ({
  id,
  label: id,
  a,
  b,
  L,
  D,
  roughness: 0.045e-3,
  minorLosses: [] as MinorLoss[],
  ...extra,
});
const pump = (id: string, a: string, b: string, H0: number, Qmax: number, speed = 1): Pump => ({
  id,
  label: id,
  a,
  b,
  H0,
  Qmax,
  speed,
  Qbep: Qmax * 0.6,
  etaMax: 0.75,
});
const system = (nodes: PipeNode[], pipes: Pipe[], pumps: Pump[] = [], fluid = water): PipeSystem => ({ fluid, nodes, pipes, pumps });

function solved(sys: PipeSystem): PipeSolution {
  const r = solvePipeSystem(sys);
  if (!r.ok) throw new Error(r.message);
  return r;
}
const flow = (sol: PipeSolution, id: string) => sol.pipes.find((p) => p.id === id)!;
const area = (D: number) => (Math.PI * D * D) / 4;
const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

describe("Bernoulli (no losses)", () => {
  it("Torricelli: a frictionless pipe from a reservoir 10 m up discharges at V = √(2g·10)", () => {
    const sol = solved(system([reservoir("R", 10), outlet("O", 0)], [pipe("1", "R", "O", 10, 0.05, { f: 0 })]));
    expect(rel(flow(sol, "1").V, Math.sqrt(2 * G * 10))).toBeLessThan(1e-9);
    expect(flow(sol, "1").pressure[1]).toBeCloseTo(0, 6); // free jet: atmospheric
  });

  it("Venturi: pressure falls where the pipe narrows, p₁ − p₂ = ρ(V₂² − V₁²)/2", () => {
    const sys = system(
      [reservoir("R", 10), junction("J1", 5), junction("J2", 5), outlet("O", 0)],
      [pipe("1", "R", "J1", 5, 0.1, { f: 0 }), pipe("2", "J1", "J2", 1, 0.05, { f: 0 }), pipe("3", "J2", "O", 5, 0.1, { f: 0 })],
    );
    const sol = solved(sys);
    const [p1, p2] = [flow(sol, "1"), flow(sol, "2")];
    expect(rel(p2.V / p1.V, 4)).toBeLessThan(1e-9); // continuity: A₁/A₂ = 4
    const drop = p1.pressure[1]! - p2.pressure[0]!;
    expect(rel(drop, (water.rho * (p2.V ** 2 - p1.V ** 2)) / 2)).toBeLessThan(1e-9);
  });
});

describe("single pipes", () => {
  it("reservoir to reservoir with f = 0.02: Δz = (fL/D + K_entrance + 1)·V²/2g", () => {
    const [dz, L, D, f] = [20, 100, 0.1, 0.02];
    const sys = system(
      [reservoir("R1", dz), reservoir("R2", 0)],
      [pipe("1", "R1", "R2", L, D, { f, minorLosses: [{ name: "Entrance", K: 0.5 }] })],
    );
    const V = Math.sqrt((2 * G * dz) / ((f * L) / D + 1.5));
    expect(rel(flow(solved(sys), "1").V, V)).toBeLessThan(1e-9);
  });

  it("Colebrook pipe: the energy equation balances and f matches Re and ε/D", () => {
    const sys = system(
      [reservoir("R1", 30), outlet("O", 0)],
      [pipe("1", "R1", "O", 300, 0.15, { minorLosses: [{ name: "Entrance", K: 0.5 }, { name: "90° elbow", K: 0.3 }] })],
    );
    const p = flow(solved(sys), "1");
    expect(rel(p.hf + p.hm, 30)).toBeLessThan(1e-9);
    expect(rel(p.f, frictionFactor(p.Re, 0.045e-3 / 0.15).f)).toBeLessThan(1e-9);
    expect(p.regime).toBe("turbulent");
  });

  it("laminar oil flow obeys Hagen–Poiseuille: h_f = 128μLQ/(πρgD⁴)", () => {
    const sys = system([reservoir("R1", 1), reservoir("R2", 0)], [pipe("1", "R1", "R2", 10, 0.02)], [], oil);
    const p = flow(solved(sys), "1");
    expect(p.regime).toBe("laminar");
    expect(rel(p.hf, (128 * oil.mu * 10 * p.Q) / (Math.PI * oil.rho * G * 0.02 ** 4))).toBeLessThan(1e-9);
    expect(rel(p.hf + p.hm, 1)).toBeLessThan(1e-9);
  });
});

describe("pipe combinations", () => {
  it("series: one flow, and the losses add", () => {
    const [f, dz] = [0.02, 15];
    const sys = system(
      [reservoir("R", dz), junction("J", 5), outlet("O", 0)],
      [pipe("1", "R", "J", 50, 0.1, { f }), pipe("2", "J", "O", 30, 0.05, { f })],
    );
    const sol = solved(sys);
    const [A1, A2] = [area(0.1), area(0.05)];
    const Q = Math.sqrt(dz / ((((f * 50) / 0.1) / A1 ** 2 + ((f * 30) / 0.05 + 1) / A2 ** 2) / (2 * G)));
    expect(rel(flow(sol, "1").Q, Q)).toBeLessThan(1e-9);
    expect(rel(flow(sol, "2").Q, Q)).toBeLessThan(1e-9);
  });

  it("parallel, equal f: equal head loss and Q₁/Q₂ = (D₁/D₂)^(5/2)·√(L₂/L₁)", () => {
    const f = 0.02;
    const sys = system(
      [reservoir("R1", 30), junction("A", 0), junction("B", 0), reservoir("R2", 0)],
      [
        pipe("in", "R1", "A", 10, 0.3, { f }),
        pipe("1", "A", "B", 400, 0.15, { f }),
        pipe("2", "A", "B", 250, 0.1, { f }),
        pipe("out", "B", "R2", 10, 0.3, { f }),
      ],
    );
    const sol = solved(sys);
    const [b1, b2] = [flow(sol, "1"), flow(sol, "2")];
    expect(rel(b1.hf, b2.hf)).toBeLessThan(1e-9);
    expect(rel(b1.Q / b2.Q, (0.15 / 0.1) ** 2.5 * Math.sqrt(250 / 400))).toBeLessThan(1e-9);
    expect(rel(flow(sol, "in").Q, b1.Q + b2.Q)).toBeLessThan(1e-9);
  });

  it("three-reservoir problem matches a hand iteration on the junction head", () => {
    const f = 0.02;
    const legs = [
      { id: "1", z: 100, L: 1000, D: 0.3 },
      { id: "2", z: 80, L: 800, D: 0.25 },
      { id: "3", z: 40, L: 600, D: 0.2 },
    ];
    const sys = system(
      [...legs.map((l) => reservoir(`R${l.id}`, l.z)), junction("J", 50)],
      legs.map((l) => pipe(l.id, `R${l.id}`, "J", l.L, l.D, { f })),
    );
    const sol = solved(sys);

    // Textbook method: guess the junction head H, find each flow, adjust H until Σ Q into J = 0.
    // Flow into a reservoir also loses its velocity head (exit, K = 1).
    const inflow = (H: number) =>
      legs.reduce((sum, l) => {
        const dz = l.z - H;
        const K = (f * l.L) / l.D + (dz < 0 ? 1 : 0);
        return sum + Math.sign(dz) * area(l.D) * Math.sqrt((2 * G * Math.abs(dz)) / K);
      }, 0);
    let [lo, hi] = [40, 100];
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2;
      if (inflow(mid) > 0) lo = mid;
      else hi = mid;
    }
    expect(sol.heads.J).toBeCloseTo((lo + hi) / 2, 8);
    expect(flow(sol, "1").Q).toBeGreaterThan(0); // highest reservoir supplies
    expect(flow(sol, "3").Q).toBeLessThan(0); // lowest receives
    const net = sol.pipes.reduce((s, p) => s + p.Q, 0);
    expect(Math.abs(net)).toBeLessThan(1e-12); // continuity at J
  });

  it("continuity with a demand: inflow − outflow = demand", () => {
    const sys = system(
      [reservoir("R", 20), junction("J", 0, 0.01), outlet("O", 0)],
      [pipe("1", "R", "J", 100, 0.15), pipe("2", "J", "O", 100, 0.1)],
    );
    const sol = solved(sys);
    expect(flow(sol, "1").Q - flow(sol, "2").Q).toBeCloseTo(0.01, 12);
  });
});

describe("pumps", () => {
  const lift = (H0: number, speed = 1) =>
    system(
      [reservoir("Sump", 0), junction("J", 0), reservoir("Tank", 20)],
      [pipe("1", "J", "Tank", 200, 0.15, { f: 0.02 })],
      [pump("P1", "Sump", "J", H0, 0.1, speed)],
    );
  const R = ((0.02 * 200) / 0.15 + 1) / (2 * G * area(0.15) ** 2); // pipe + exit

  it("operating point: H0 − AQ² = H_static + RQ²", () => {
    const sol = solved(lift(40));
    const A = 40 / 0.1 ** 2;
    const Q = Math.sqrt((40 - 20) / (A + R));
    expect(rel(sol.pumps[0].Q, Q)).toBeLessThan(1e-9);
    expect(rel(sol.pumps[0].H, 20 + R * Q * Q)).toBeLessThan(1e-9);
  });

  it("affinity laws: shut-off head ∝ N², zero-head flow ∝ N", () => {
    const p = pump("P", "a", "b", 40, 0.1, 0.8);
    expect(pumpHead(p, 0)).toBeCloseTo(0.64 * 40, 12);
    expect(pumpHead(p, 0.08)).toBeCloseTo(0, 12);
    const sol = solved(lift(40, 0.8));
    expect(rel(sol.pumps[0].Q, Math.sqrt((0.64 * 40 - 20) / (40 / 0.01 + R)))).toBeLessThan(1e-9);
  });

  it("a pump that cannot beat the static lift stays shut (non-return valve)", () => {
    const sol = solved(lift(15));
    expect(sol.pumps[0]).toMatchObject({ Q: 0, closed: true });
    expect(sol.warnings[0]).toMatch(/non-return valve/);
  });

  it("system curve: H_static + RQ², and it meets the pump curve at the operating point", () => {
    const sys = lift(40);
    const curve = systemCurve(sys, "P1")!;
    expect(curve.H[0]).toBeCloseTo(20, 9);
    curve.Q.forEach((q, i) => expect(rel(curve.H[i], 20 + R * q * q)).toBeLessThan(1e-9));
    const op = solved(sys).pumps[0];
    expect(rel(20 + R * op.Q ** 2, pumpHead(sys.pumps[0], op.Q))).toBeLessThan(1e-9);
  });
});

describe("invalid networks", () => {
  it("needs a fixed head and every junction connected", () => {
    expect(solvePipeSystem(system([junction("J", 0)], [])).ok).toBe(false);
    const r = solvePipeSystem(system([reservoir("R", 10), junction("J", 0), outlet("O", 0)], [pipe("1", "R", "O", 10, 0.1)]));
    expect(r).toMatchObject({ ok: false, message: expect.stringMatching(/J is not connected/) });
  });
});
