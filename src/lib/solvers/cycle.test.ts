import { describe, expect, it } from "vitest";
import type { CycleSystem, Device, Process, ProcessKind, Target } from "@/types/cycle";
import { solveCycle, type CycleSolution } from "./cycle";

const air = { kind: "ideal-gas" as const, name: "Air", cp: 1004.5, R: 287 }; // k = 1.4
const k = 1.4;
const cp = 1004.5;

let n = 0;
const proc = (kind: ProcessKind, target: Target, device: Device = "piston", efficiency?: number): Process => ({
  id: `p${++n}`,
  label: `Process ${n}`,
  device,
  kind,
  target,
  efficiency,
});

function solved(sys: CycleSystem): CycleSolution {
  const r = solveCycle(sys);
  if (!r.ok) throw new Error(r.message);
  return r;
}
const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

const otto = (r: number, qIn: number): CycleSystem => ({
  mode: "piston",
  fluid: air,
  start: { p: 100e3, T: 290 },
  processes: [
    proc("isentropic", { kind: "volumeRatio", r: 1 / r }),
    proc("isochoric", { kind: "heat", q: qIn }),
    proc("isentropic", { kind: "match", property: "v", state: 1 }),
    proc("isochoric", { kind: "close" }),
  ],
});

const brayton = (rp: number, T3: number, etaC?: number, etaT?: number): CycleSystem => ({
  mode: "flow",
  fluid: air,
  start: { p: 100e3, T: 300 },
  processes: [
    proc("isentropic", { kind: "pressureRatio", r: rp }, "compressor", etaC),
    proc("isobaric", { kind: "temperature", T: T3 }, "combustor"),
    proc("isentropic", { kind: "match", property: "p", state: 1 }, "turbine", etaT),
    proc("isobaric", { kind: "close" }, "cooler"),
  ],
});

const rankine = (pBoiler: number, T3: number, pCond: number, etaT?: number, etaP?: number): CycleSystem => ({
  mode: "flow",
  fluid: { kind: "steam" },
  start: { p: pCond, x: 0 },
  processes: [
    proc("isentropic", { kind: "pressure", p: pBoiler }, "pump", etaP),
    proc("isobaric", { kind: "temperature", T: T3 }, "boiler"),
    proc("isentropic", { kind: "match", property: "p", state: 1 }, "turbine", etaT),
    proc("isobaric", { kind: "close" }, "condenser"),
  ],
});

describe("air-standard cycles (cold air, k = 1.4)", () => {
  it("Otto: η = 1 − 1/r^(k−1) = 56.5% at r = 8, and MEP = w_net/(v₁ − v₂)", () => {
    const sol = solved(otto(8, 800e3));
    expect(rel(sol.efficiency, 1 - 8 ** -(k - 1))).toBeLessThan(1e-9);
    expect(sol.states[1].T).toBeCloseTo(290 * 8 ** 0.4, 6);
    const v1 = (287 * 290) / 100e3;
    expect(rel(sol.mep!, sol.wNet / (v1 - v1 / 8))).toBeLessThan(1e-9);
  });

  it("Diesel: η = 1 − (rc^k − 1) / (k (rc − 1) r^(k−1)) = 61.4% at r = 16, rc = 2", () => {
    const sys: CycleSystem = {
      mode: "piston",
      fluid: air,
      start: { p: 95e3, T: 300 },
      processes: [
        proc("isentropic", { kind: "volumeRatio", r: 1 / 16 }),
        proc("isobaric", { kind: "volumeRatio", r: 2 }),
        proc("isentropic", { kind: "match", property: "v", state: 1 }),
        proc("isochoric", { kind: "close" }),
      ],
    };
    const expected = 1 - (2 ** k - 1) / (k * (2 - 1) * 16 ** (k - 1));
    expect(rel(solved(sys).efficiency, expected)).toBeLessThan(1e-9);
    expect(expected).toBeCloseTo(0.614, 3);
  });

  it("ideal Brayton: η = 1 − 1/rp^((k−1)/k) = 44.8% at rp = 8", () => {
    const sol = solved(brayton(8, 1300));
    expect(rel(sol.efficiency, 1 - 8 ** -((k - 1) / k))).toBeLessThan(1e-9);
  });

  it("Brayton with ηc = 0.8 and ηt = 0.85 matches the hand calculation", () => {
    const sol = solved(brayton(8, 1300, 0.8, 0.85));
    const T2s = 300 * 8 ** ((k - 1) / k);
    const T2 = 300 + (T2s - 300) / 0.8;
    const T4 = 1300 - 0.85 * (1300 - 1300 / 8 ** ((k - 1) / k));
    const wNet = cp * (1300 - T4 - (T2 - 300));
    expect(rel(sol.wNet, wNet)).toBeLessThan(1e-9);
    expect(rel(sol.efficiency, wNet / (cp * (1300 - T2)))).toBeLessThan(1e-9);
    expect(rel(sol.backWork!, (T2 - 300) / (1300 - T4))).toBeLessThan(1e-9);
    expect(sol.processes[0].reversible).toBe(false);
  });

  it("Carnot: η = 1 − T_L/T_H, equal to the Carnot limit", () => {
    const sys: CycleSystem = {
      mode: "piston",
      fluid: air,
      start: { p: 2e6, T: 1000 },
      processes: [
        proc("isothermal", { kind: "volumeRatio", r: 2 }),
        proc("isentropic", { kind: "temperature", T: 300 }),
        proc("isothermal", { kind: "volumeRatio", r: 0.5 }),
        proc("isentropic", { kind: "close" }),
      ],
    };
    const sol = solved(sys);
    expect(rel(sol.efficiency, 1 - 300 / 1000)).toBeLessThan(1e-9);
    expect(rel(sol.carnot, 0.7)).toBeLessThan(1e-9);
  });
});

describe("Rankine cycles (IAPWS-IF97 steam)", () => {
  it("simple ideal Rankine, 3 MPa / 350 °C / 75 kPa: η ≈ 26.0%", () => {
    const sol = solved(rankine(3e6, 623.15, 75e3));
    expect(sol.efficiency).toBeCloseTo(0.26, 2);
    expect(-sol.processes[0].w / 1e3).toBeCloseTo(3.03, 1); // pump work ≈ v·Δp
    expect(sol.states[3].x).toBeCloseTo(0.886, 2); // turbine exit quality
  });

  it("reheat, 15 MPa / 600 °C, reheat at 4 MPa to 600 °C, 10 kPa: η ≈ 45%, drier turbine exit", () => {
    const sys: CycleSystem = {
      mode: "flow",
      fluid: { kind: "steam" },
      start: { p: 10e3, x: 0 },
      processes: [
        proc("isentropic", { kind: "pressure", p: 15e6 }, "pump"),
        proc("isobaric", { kind: "temperature", T: 873.15 }, "boiler"),
        proc("isentropic", { kind: "pressure", p: 4e6 }, "turbine"),
        proc("isobaric", { kind: "temperature", T: 873.15 }, "boiler"),
        proc("isentropic", { kind: "match", property: "p", state: 1 }, "turbine"),
        proc("isobaric", { kind: "close" }, "condenser"),
      ],
    };
    const sol = solved(sys);
    expect(sol.efficiency).toBeCloseTo(0.45, 2);
    expect(sol.states[5].x).toBeCloseTo(0.896, 2);
    const noReheat = solved(rankine(15e6, 873.15, 10e3));
    expect(sol.states[5].x!).toBeGreaterThan(noReheat.states[3].x!);
  });

  it("turbine and pump efficiencies lower η", () => {
    const ideal = solved(rankine(3e6, 623.15, 75e3));
    const real = solved(rankine(3e6, 623.15, 75e3, 0.87, 0.85));
    expect(real.efficiency).toBeLessThan(ideal.efficiency);
    expect(real.states[3].h).toBeGreaterThan(ideal.states[3].h); // less work extracted, so more enthalpy leaves the turbine
  });
});

describe("energy balance and validation", () => {
  it("every cycle closes: Σq = Σw", () => {
    for (const sys of [otto(8, 800e3), brayton(10, 1400, 0.85, 0.9), rankine(8e6, 773.15, 20e3, 0.85, 0.8)]) {
      const sol = solved(sys);
      const qNet = sol.processes.reduce((s, p) => s + p.q, 0);
      expect(Math.abs(qNet - sol.wNet) / sol.qIn).toBeLessThan(1e-9);
    }
  });

  it("explains a cycle that cannot close", () => {
    const sys = brayton(8, 1300);
    sys.processes[2] = proc("isentropic", { kind: "pressure", p: 200e3 }, "turbine");
    expect(solveCycle(sys)).toMatchObject({ ok: false, message: expect.stringMatching(/cannot return to state 1/) });
  });

  it("rejects steam processes outside v1", () => {
    const sys = rankine(3e6, 623.15, 75e3);
    sys.processes[1] = proc("isochoric", { kind: "temperature", T: 700 }, "boiler");
    expect(solveCycle(sys)).toMatchObject({ ok: false, message: expect.stringMatching(/not supported/) });
  });
});
