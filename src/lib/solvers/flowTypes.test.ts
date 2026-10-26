import { describe, expect, it } from "vitest";
import type { FlowFluid, FlowSchedule, FlowTypesSystem, PipeSection } from "@/types/flowTypes";
import {
  advanceMean,
  areaRatio,
  axialVelocity,
  classifyFlow,
  densityRatio,
  entranceLength,
  flowRate,
  fluxWithin,
  intermittency,
  meanFlow,
  meterReading,
  powerLawMeanRatio,
  radiusAt,
  regimeOf,
  regimesAlong,
  solveFlowTypes,
  stationAt,
  subsonicMach,
  volumePassed,
  volumeTo,
  vorticity,
  type FlowTypesResult,
} from "./flowTypes";

const water: FlowFluid = { name: "Water", rho: 1000, mu: 1e-3 };
const air: FlowFluid = { name: "Air", rho: 1.204, mu: 1.81e-5, gas: { k: 1.4, R: 287, T0: 293.15 } };
const section = (id: string, length: number, dIn: number, dOut = dIn): PipeSection => ({ id, length, dIn, dOut });
const steady = (Q: number): FlowSchedule => ({ kind: "steady", Q });
const system = (sections: PipeSection[], flow: FlowSchedule, fluid = water): FlowTypesSystem => ({ fluid, sections, flow, injectors: [], meters: [] });
const area = (D: number) => (Math.PI * D * D) / 4;
const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);
/** Q for a given Reynolds number in a pipe of diameter D (liquid). */
const QforRe = (Re: number, D: number, fluid = water) => (Re * fluid.mu * Math.PI * D) / (4 * fluid.rho);

function solved(sys: FlowTypesSystem, t = 0) {
  const r = solveFlowTypes(sys, t);
  if (!r.ok) throw new Error(r.message);
  return r as Extract<FlowTypesResult, { ok: true }>;
}

describe("continuity in one dimension", () => {
  it("Bansal: D₁ = 10 cm, D₂ = 15 cm, V₁ = 5 m/s → Q = 0.03927 m³/s and V₂ = 2.22 m/s", () => {
    const Q = 5 * area(0.1);
    expect(Q).toBeCloseTo(0.03927, 5);
    const sys = system([section("1", 1, 0.1), section("2", 1, 0.15)], steady(Q));
    expect(meanFlow(sys, 0.5, Q).V).toBeCloseTo(5, 12);
    expect(meanFlow(sys, 1.5, Q).V).toBeCloseTo(2.22, 2);
  });

  it("A taper changes V in proportion to 1/D²", () => {
    const sys = system([section("1", 2, 0.04, 0.02)], steady(1e-3));
    const [V1, Vmid, V2] = [0, 1, 2].map((x) => meanFlow(sys, x, 1e-3).V);
    expect(rel(V2 / V1, 4)).toBeLessThan(1e-12);
    expect(rel(Vmid / V1, (0.04 / 0.03) ** 2)).toBeLessThan(1e-12);
  });

  it("pipe volume up to x adds frustums", () => {
    const sys = system([section("1", 1, 0.02), section("2", 1, 0.02, 0.04)], steady(1e-4));
    expect(rel(volumeTo(sys, 1), area(0.02))).toBeLessThan(1e-12);
    expect(rel(volumeTo(sys, 2), area(0.02) + (Math.PI / 12) * (0.02 ** 2 + 0.02 * 0.04 + 0.04 ** 2))).toBeLessThan(1e-12);
  });
});

describe("Reynolds number and regime", () => {
  it("laminar below 2000, turbulent above 4000, as in the pipe-systems module", () => {
    expect(regimeOf(1999)).toBe("laminar");
    expect(regimeOf(3000)).toBe("transitional");
    expect(regimeOf(4001)).toBe("turbulent");
    expect(intermittency(3000)).toBeCloseTo(0.5, 12);
  });

  it("Re = ρVD/μ through the inlet", () => {
    const D = 0.02;
    const sol = solved(system([section("1", 1.5, D)], steady(QforRe(1500, D))));
    expect(sol.inlet.Re).toBeCloseTo(1500, 9);
    expect(sol.inlet.V).toBeCloseTo((1500 * 1e-3) / (1000 * D), 12);
  });

  it("a contraction raises Re ∝ 1/D and can carry laminar flow into transition", () => {
    const sol = solved(system([section("1", 1, 0.03, 0.015)], steady(QforRe(1500, 0.03))));
    expect(sol.outlet.Re).toBeCloseTo(3000, 6);
    expect(regimesAlong(sol.sections)).toEqual(["laminar", "transitional"]);
  });

  it("transitional flow is turbulent about γ of the time, in puffs that travel with the flow", () => {
    const D = 0.02;
    const sys = system([section("1", 2, D)], steady(QforRe(3000, D)));
    let turbulent = 0;
    const N = 4000;
    for (let i = 0; i < N; i++) if (stationAt(sys, 1, i * 0.37).turbulent) turbulent++;
    expect(Math.abs(turbulent / N - 0.5)).toBeLessThan(0.06);
    // A puff seen at x = 0.5 m is seen again at x = 1.5 m one bulk transit time later.
    const V = meanFlow(sys, 0, QforRe(3000, D)).V;
    for (let i = 0; i < 50; i++) {
      const t = 3 + i * 0.29;
      expect(stationAt(sys, 1.5, t + 1 / V).turbulent).toBe(stationAt(sys, 0.5, t).turbulent);
    }
  });
});

describe("velocity profiles", () => {
  const D = 0.02;
  const R = D / 2;
  // Long pipe so the outlet is fully developed: laminar Le = 0.06 × 1000 × 0.02 = 1.2 m.
  const lam = system([section("1", 5, D)], steady(QforRe(1000, D)));
  const V = (1000 * 1e-3) / (1000 * D);

  it("entrance length: Le = 0.06 Re D laminar and 4.4 Re^(1/6) D turbulent", () => {
    expect(entranceLength(1000, D, false)).toBeCloseTo(1.2, 12);
    expect(entranceLength(1e5, D, true)).toBeCloseTo(4.4 * 1e5 ** (1 / 6) * D, 12);
    expect(entranceLength(1e5, D, true)).toBeCloseTo(0.6, 3); // about 30 D
  });

  it("fully developed laminar flow is parabolic: u = 2V(1 − r²/R²), u_max = 2V", () => {
    const st = stationAt(lam, 4, 0);
    expect(st.delta).toBe(1);
    expect(st.Uc).toBeCloseTo(2 * V, 12);
    for (const f of [0, 0.3, 0.6, 0.9]) expect(axialVelocity(st, f * R)).toBeCloseTo(2 * V * (1 - f * f), 12);
  });

  it("the profile is uniform at the inlet and develops along the entrance length", () => {
    expect(stationAt(lam, 0, 0).Uc).toBeCloseTo(V, 12);
    const quarter = stationAt(lam, 0.3, 0); // x/Le = 1/4, so δ/R = 1/2
    expect(quarter.delta).toBeCloseTo(0.5, 12);
    expect(quarter.Uc).toBeGreaterThan(V);
    expect(quarter.Uc).toBeLessThan(2 * V);
    expect(stationAt(lam, 1.2, 0).delta).toBeCloseTo(1, 12);
  });

  it("every profile carries the flow: ∫u·2πr dr = Q", () => {
    const Q = QforRe(1000, D);
    const turb = system([section("1", 2, D)], steady(QforRe(2e4, D)));
    for (const [sys, flow] of [
      [lam, Q],
      [turb, QforRe(2e4, D)],
    ] as const) {
      for (const x of [0.05, 0.3, 0.9, 1.9]) {
        const st = stationAt(sys, x, 0);
        let sum = 0;
        const n = 20000;
        for (let i = 0; i < n; i++) {
          const r = ((i + 0.5) / n) * R;
          sum += axialVelocity(st, r) * 2 * Math.PI * r * (R / n);
        }
        expect(rel(sum, flow)).toBeLessThan(1e-3);
        expect(rel(fluxWithin(st, R), flow)).toBeLessThan(1e-12);
      }
    }
  });

  it("turbulent 1/7-power law: V/u_max = 2n²/((n + 1)(2n + 1)) = 0.817", () => {
    expect(powerLawMeanRatio(7)).toBeCloseTo(0.8167, 4);
    const turb = system([section("1", 3, D)], steady(QforRe(1e5, D)));
    const st = stationAt(turb, 2.9, 0);
    expect(st.turbulent).toBe(true);
    expect(st.delta).toBe(1);
    expect(st.n).toBeGreaterThan(6);
    expect(st.n).toBeLessThan(9);
    expect(rel(st.V / st.Uc, powerLawMeanRatio(st.n))).toBeLessThan(1e-12);
  });
});

describe("vorticity", () => {
  const D = 0.02;
  const R = D / 2;
  const sys = system([section("1", 5, D)], steady(QforRe(1000, D)));
  const V = 0.05;

  it("fully developed laminar: ω = 4V r/R², anticlockwise above the axis, zero on it", () => {
    const st = stationAt(sys, 4, 0);
    expect(vorticity(st, 0.5 * R)).toBeCloseTo((4 * V * 0.5) / R, 9);
    expect(vorticity(st, -0.5 * R)).toBeCloseTo((-4 * V * 0.5) / R, 9);
    expect(vorticity(st, 0)).toBe(0);
    expect(vorticity(st, 0.999999 * R)).toBeCloseTo((4 * V) / R, 3); // wall shear τ = μ·4V/R = 8μV/D
  });

  it("the uniform core of the entrance region is irrotational", () => {
    const st = stationAt(sys, 0.3, 0); // δ/R = 1/2
    expect(vorticity(st, 0.2 * R)).toBe(0);
    expect(vorticity(st, 0.8 * R)).toBeGreaterThan(0);
    const core = meterReading(sys, { id: "m", x: 0.3, r: 0.2 }, 0);
    expect(core.irrotational).toBe(true);
    expect(meterReading(sys, { id: "m", x: 0.3, r: 0.8 }, 0).irrotational).toBe(false);
  });
});

describe("particle tracking conserves mass", () => {
  const D = 0.02;

  it("on the axis of fully developed laminar flow a particle moves at 2V", () => {
    const sys = system([section("1", 5, D)], steady(QforRe(1000, D)));
    const p = advanceMean({ x: 3, y: 0, z: 0 }, 0.1, (x) => stationAt(sys, x, 0));
    expect(p.x - 3).toBeCloseTo(2 * 0.05 * 0.1, 12);
    expect(p.y).toBe(0);
    const q = advanceMean({ x: 3, y: 0.004, z: 0.003 }, 0.1, (x) => stationAt(sys, x, 0));
    expect(Math.hypot(q.y, q.z)).toBeCloseTo(0.005, 9); // r unchanged in parallel flow
  });

  it("in a contraction a particle keeps the same share of the flow inside it", () => {
    const sys = system([section("1", 0.5, 0.03, 0.015)], steady(QforRe(800, 0.03)));
    const station = (x: number) => stationAt(sys, x, 0);
    let p = { x: 0.05, y: 0.006, z: 0 };
    const share = (q: typeof p) => fluxWithin(station(q.x), q.y) / fluxWithin(station(q.x), station(q.x).R);
    const f0 = share(p);
    for (let i = 0; i < 40; i++) p = advanceMean(p, 0.2, station);
    expect(p.x).toBeGreaterThan(0.3);
    expect(Math.abs(share(p) - f0)).toBeLessThan(1e-6);
    expect(p.y).toBeLessThan(0.006); // squeezed towards the axis
  });

  it("radiusAt inverts fluxWithin", () => {
    const sys = system([section("1", 3, D)], steady(QforRe(2e4, D)));
    const st = stationAt(sys, 1, 0);
    for (const f of [0.01, 0.3, 0.7, 0.99]) {
      const r = radiusAt(st, f, 0.002);
      expect(fluxWithin(st, r) / fluxWithin(st, st.R)).toBeCloseTo(f, 9);
    }
  });
});

describe("compressible flow of a gas (isentropic, subsonic)", () => {
  it("area ratio A/A* = 1.340 at M = 0.5, and inverts", () => {
    expect(areaRatio(0.5, 1.4)).toBeCloseTo(1.3398, 4);
    expect(subsonicMach(1.3398, 1.4)).toBeCloseTo(0.5, 4);
    expect(subsonicMach(0.9, 1.4)).toBeNaN();
  });

  it("ρ/ρ₀ = 0.956 at M = 0.3: the 5% rule for treating a gas as incompressible", () => {
    expect(densityRatio(0.3, 1.4)).toBeCloseTo(0.9564, 4);
  });

  it("in a contraction ρAV is constant, and V rises more than AV = const predicts", () => {
    const D1 = 0.025;
    const Q = 0.4 * 340 * area(D1); // inlet near M = 0.4
    const sys = system([section("1", 1, D1, 0.02)], steady(Q), air);
    const sol = solved(sys);
    const [a, b] = [sol.inlet, sol.outlet];
    expect(rel(a.rho * a.A * a.V, b.rho * b.A * b.V)).toBeLessThan(1e-9);
    expect(b.V).toBeGreaterThan((a.V * a.A) / b.A);
    expect(b.rho).toBeLessThan(a.rho);
    expect(classifyFlow(sys, sol, "1d")[4].label).toBe("Compressible");
  });

  it("reports choking when the throat is smaller than A*", () => {
    const D1 = 0.025;
    const sys = system([section("1", 1, D1, 0.016)], steady(0.6 * 340 * area(D1)), air);
    const r = solveFlowTypes(sys, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/Choked/);
  });
});

describe("valve schedules", () => {
  it("a ramp changes Q at a steady rate, then holds", () => {
    const s: FlowSchedule = { kind: "ramp", Q0: 1e-5, Q1: 5e-5, duration: 20 };
    expect(flowRate(s, 10).Q).toBeCloseTo(3e-5, 15);
    expect(flowRate(s, 10).dQdt).toBeCloseTo(2e-6, 15);
    expect(flowRate(s, 30)).toEqual({ Q: 5e-5, dQdt: 0 });
    expect(volumePassed(s, 20)).toBeCloseTo(20 * 3e-5, 15); // mean Q × time
    expect(volumePassed(s, 30)).toBeCloseTo(20 * 3e-5 + 10 * 5e-5, 15);
  });

  it("a pulsating flow integrates to Q·t over whole periods", () => {
    const s: FlowSchedule = { kind: "pulsating", Q: 2e-5, amplitude: 0.4, period: 5 };
    expect(volumePassed(s, 15)).toBeCloseTo(2e-5 * 15, 15);
    expect(flowRate(s, 1.25).Q).toBeCloseTo(2e-5 * 1.4, 15);
  });
});

describe("classification", () => {
  const D = 0.02;
  const labels = (sys: FlowTypesSystem, t = 0, view: "1d" | "2d" | "3d" = "2d") => classifyFlow(sys, solved(sys, t), view).map((c) => c.label);

  it("Reynolds' laminar experiment: steady, uniform, laminar, rotational, incompressible", () => {
    const [time, space, regime, rotation, density, dims] = labels(system([section("1", 1.5, D)], steady(QforRe(1200, D))));
    expect([time, space, regime, density, dims]).toEqual(["Steady", "Uniform", "Laminar", "Incompressible", "2D: u(x, r)"]);
    expect(rotation).toMatch(/^Rotational/);
  });

  it("opening the valve makes the flow unsteady until it stops moving", () => {
    const sys = system([section("1", 1.5, D)], { kind: "ramp", Q0: QforRe(800, D), Q1: QforRe(6000, D), duration: 20 });
    expect(labels(sys, 5)[0]).toBe("Unsteady");
    expect(labels(sys, 25)[0]).toBe("Steady");
    expect(labels(sys, 25)[2]).toBe("Turbulent");
  });

  it("a taper makes the flow non-uniform", () => {
    expect(labels(system([section("1", 1, 0.03, 0.015)], steady(QforRe(800, 0.03))))[1]).toBe("Non-uniform");
  });

  it("names the dimensionality of the chosen representation", () => {
    const sys = system([section("1", 1.5, D)], steady(QforRe(1200, D)));
    expect(labels(sys, 0, "1d")[5]).toBe("1D (mean velocity)");
    expect(labels(sys, 0, "3d")[5]).toBe("3D");
  });
});
