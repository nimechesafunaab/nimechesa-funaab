import { describe, expect, it } from "vitest";
import type { CustomField, FlowElement, KinematicsSystem, Loop } from "@/types/kinematics";
import {
  classifyKinematics,
  fieldProblem,
  kinematicsAt,
  loopIntegrals,
  potentialGrid,
  rotationAt,
  potentials,
  stagnationPoints,
  streamFunction,
  velocity,
  velocityPotential,
} from "./kinematics";

const sys = (elements: FlowElement[], window = { x0: -5, x1: 5, y0: -3, y1: 3 }): KinematicsSystem => ({ elements, loops: [], markers: [], window, z: 0, rho: 1000 });
const custom = (field: CustomField): FlowElement => ({ id: "c", kind: "custom", field });
const uniform = (U: number, angle = 0): FlowElement => ({ id: "u", kind: "uniform", U, angle });
const source = (q: number, x = 0, y = 0): FlowElement => ({ id: "s", kind: "source", q, x, y });
const vortex = (gamma: number, x = 0, y = 0, core = 0): FlowElement => ({ id: "v", kind: "vortex", gamma, core, x, y });
const doublet = (mu: number, angle = 0): FlowElement => ({ id: "d", kind: "doublet", mu, angle, x: 0, y: 0 });
const circle = (x: number, y: number, d: number): Loop => ({ id: "l", shape: "circle", x, y, w: d, h: d });
const square = (x: number, y: number, a: number): Loop => ({ id: "l", shape: "rectangle", x, y, w: a, h: a });

describe("Bansal's textbook fields", () => {
  it("φ = 5(x² − y²): at (4, 5), u = −∂φ/∂x = −40 and v = −∂φ/∂y = 50", () => {
    const [u, v] = velocity(sys([custom({ given: "phi", phi: "5(x^2 - y^2)" })], { x0: 0, x1: 8, y0: 0, y1: 8 }), 4, 5, 0, 0);
    expect(u).toBeCloseTo(-40, 6);
    expect(v).toBeCloseTo(50, 6);
  });

  it("ψ = 2xy: at (2, 3), u = −4, v = 6, |V| = 7.21; irrotational, with φ = x² − y²", () => {
    const s = sys([custom({ given: "psi", psi: "2xy" })], { x0: -4, x1: 4, y0: -4, y1: 4 });
    const k = kinematicsAt(s, 2, 3, 0, 0);
    expect(k.V[0]).toBeCloseTo(-4, 6);
    expect(k.V[1]).toBeCloseTo(6, 6);
    expect(k.speed).toBeCloseTo(7.211, 3);
    expect(potentials(s, 0)).toEqual({ psi: true, phi: true });
    // φ is found by integration, so it matches x² − y² up to a constant.
    const phi = (x: number, y: number) => velocityPotential(s, x, y, 0, 0);
    expect(phi(2, 3) - phi(1, 1)).toBeCloseTo(4 - 9 - 0, 6);
  });

  it("V = x²y i + y²z j − (2xyz + yz²) k is a possible flow; at (2, 1, 3) |V| = 21.59 and |a| = 126.18", () => {
    const s = sys([custom({ given: "velocity", u: "x^2 y", v: "y^2 z", w: "-(2xyz + yz^2)" })], { x0: 0, x1: 4, y0: 0, y1: 4 });
    const k = kinematicsAt(s, 2, 1, 3, 0);
    expect(k.V).toEqual([4, 3, -21]);
    expect(k.speed).toBeCloseTo(21.587, 3);
    expect(k.divergence).toBeCloseTo(0, 6);
    expect(k.acceleration[0]).toBeCloseTo(28, 5);
    expect(k.acceleration[1]).toBeCloseTo(-3, 5);
    expect(k.acceleration[2]).toBeCloseTo(123, 5);
    expect(Math.hypot(...k.acceleration)).toBeCloseTo(126.18, 2);
    expect(classifyKinematics({ ...s, z: 3 }, 0).find((c) => c.pair === "Continuity")!.label).toBe("Satisfied");
  });

  it("u = x² + y² + z², v = xy² − yz² + xy needs w = −3xz − 2xyz + z³/3 for continuity", () => {
    const s = sys([custom({ given: "velocity", u: "x^2 + y^2 + z^2", v: "xy^2 - yz^2 + xy", w: "-3xz - 2xyz + z^3/3" })]);
    for (const [x, y, z] of [
      [1, 2, 3],
      [-2, 0.5, 1],
    ])
      expect(kinematicsAt(s, x, y, z, 0).divergence).toBeCloseTo(0, 6);
    const wrong = sys([custom({ given: "velocity", u: "x^2 + y^2 + z^2", v: "xy^2 - yz^2 + xy", w: "0" })]);
    expect(classifyKinematics({ ...wrong, z: 1 }, 0).find((c) => c.pair === "Continuity")!.label).toBe("Violated");
  });

  it("u = 2x², v = −4xy satisfies continuity", () => {
    const s = sys([custom({ given: "velocity", u: "2x^2", v: "-4xy", w: "0" })]);
    expect(kinematicsAt(s, 1.3, -0.7, 0, 0).divergence).toBeCloseTo(0, 6);
  });
});

describe("rotation, deformation and vorticity", () => {
  it("solid-body (forced vortex) rotation: ω = Ω, vorticity 2Ω, no deformation, no φ", () => {
    const s = sys([{ id: "f", kind: "forced", omega: 1.5, x: 0, y: 0 }]);
    const k = kinematicsAt(s, 0.7, -0.4, 0, 0);
    expect(k.rotation[2]).toBeCloseTo(1.5, 8);
    expect(k.linear[0]).toBeCloseTo(0, 8);
    expect(k.angular[0]).toBeCloseTo(0, 8);
    expect(Number.isNaN(k.phi)).toBe(true);
    expect(k.psi).toBeCloseTo((1.5 * (0.49 + 0.16)) / 2, 10); // ψ = Ωr²/2 (Bansal signs)
  });

  it("shear flow u = ky has straight streamlines but is rotational: ω = −k/2, angular deformation k/2", () => {
    const k = kinematicsAt(sys([{ id: "sh", kind: "shear", k: 2 }]), 0.3, 1.2, 0, 0);
    expect(k.rotation[2]).toBeCloseTo(-1, 8);
    expect(k.angular[0]).toBeCloseTo(1, 8);
    expect(classifyKinematics(sys([{ id: "sh", kind: "shear", k: 2 }]), 0).find((c) => c.pair === "Rotational / irrotational")!.label).toBe("Rotational");
  });

  it("free vortex: irrotational away from the centre; Rankine core rotates at Γ/(2πa²)", () => {
    expect(kinematicsAt(sys([vortex(4)]), 1, 1, 0, 0).rotation[2]).toBeCloseTo(0, 8);
    expect(kinematicsAt(sys([vortex(4, 0, 0, 1)]), 0.2, 0.1, 0, 0).rotation[2]).toBeCloseTo(4 / (2 * Math.PI), 8);
  });
});

describe("Bansal signs for ψ and φ", () => {
  it("uniform flow U along x: ψ = −Uy, φ = −Ux", () => {
    const s = sys([uniform(3)]);
    expect(streamFunction(s, 1, 2, 0)).toBeCloseTo(-6, 12);
    expect(velocityPotential(s, 1, 2, 0, 0)).toBeCloseTo(-3, 12);
  });

  it("every element: u = −∂ψ/∂y, v = ∂ψ/∂x, and (when irrotational) u = −∂φ/∂x, v = −∂φ/∂y", () => {
    const elements: FlowElement[] = [uniform(2, 30), source(1.5, 0.5, -0.4), vortex(3, -1, 0.6), doublet(2, 20)];
    for (const el of elements) {
      const s = sys([el]);
      const [x, y, h] = [1.7, 1.1, 1e-5];
      const [u, v] = velocity(s, x, y, 0, 0);
      const psi = (X: number, Y: number) => streamFunction(s, X, Y, 0);
      const phi = (X: number, Y: number) => velocityPotential(s, X, Y, 0, 0);
      expect(-(psi(x, y + h) - psi(x, y - h)) / (2 * h)).toBeCloseTo(u, 6);
      expect((psi(x + h, y) - psi(x - h, y)) / (2 * h)).toBeCloseTo(v, 6);
      expect(-(phi(x + h, y) - phi(x - h, y)) / (2 * h)).toBeCloseTo(u, 6);
      expect(-(phi(x, y + h) - phi(x, y - h)) / (2 * h)).toBeCloseTo(v, 6);
    }
  });

  it("streamlines and equipotentials cross at right angles: slopes v/u and −u/v", () => {
    const s = sys([uniform(1), source(2)]);
    const [u, v] = velocity(s, 1.2, 0.8, 0, 0);
    expect((v / u) * (-u / v)).toBeCloseTo(-1, 12);
  });
});

describe("potential flows", () => {
  it("Rankine half-body: stagnation q/(2πU) upstream of the source, half-width q/(2U) far downstream", () => {
    const [U, q] = [1, 2];
    const s = sys([uniform(U), source(q)], { x0: -4, x1: 20, y0: -3, y1: 3 });
    const st = stagnationPoints(s, 0);
    expect(st).toHaveLength(1);
    expect(st[0].x).toBeCloseTo(-q / (2 * Math.PI * U), 6);
    expect(st[0].y).toBeCloseTo(0, 6);
    // The dividing streamline is ψ = ψ(stagnation point); far downstream it sits at y = q/(2U).
    const psi0 = streamFunction(s, st[0].x, 1e-9, 0);
    const x = 1e4;
    let [lo, hi] = [0.1, 3];
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if ((streamFunction(s, x, mid, 0) - psi0) * (streamFunction(s, x, lo, 0) - psi0) > 0) lo = mid;
      else hi = mid;
    }
    expect(lo).toBeCloseTo(q / (2 * U), 3);
  });

  it("flow round a cylinder: a = √(μ/2πU), surface speed 2U sin θ", () => {
    const [U, a] = [2, 1];
    const mu = 2 * Math.PI * U * a * a;
    const s = sys([uniform(U), doublet(mu)]);
    for (const th of [0.3, Math.PI / 2, 2.4]) {
      const [u, v] = velocity(s, a * Math.cos(th), a * Math.sin(th), 0, 0);
      expect(Math.hypot(u, v)).toBeCloseTo(2 * U * Math.sin(th), 8);
      expect(u * Math.cos(th) + v * Math.sin(th)).toBeCloseTo(0, 8); // no flow through the surface
    }
    const st = stagnationPoints(s, 0).sort((p, q) => p.x - q.x);
    expect(st).toHaveLength(2);
    [-1, 1].forEach((x, i) => {
      expect(st[i].x).toBeCloseTo(x, 6);
      expect(st[i].y).toBeCloseTo(0, 6);
    });
  });

  it("spinning cylinder: stagnation points at sin θ = Γ/(4πUa); lift ρUΓ follows", () => {
    const [U, a, G] = [1, 1, 6];
    const s = sys([uniform(U), doublet(2 * Math.PI * U * a * a), vortex(-G)]); // clockwise Γ gives lift upwards
    const st = stagnationPoints(s, 0);
    expect(st).toHaveLength(2);
    for (const p of st) {
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(a, 6);
      expect(p.y / a).toBeCloseTo(-G / (4 * Math.PI * U * a), 6);
    }
  });
});

describe("circulation and net outflow", () => {
  it("free vortex: Γ round any loop that encloses it, zero round one that does not", () => {
    const s = sys([vortex(5)]);
    expect(loopIntegrals(s, circle(0.3, -0.2, 2), 0).circulation).toBeCloseTo(5, 8);
    expect(loopIntegrals(s, square(0.2, 0.1, 1.5), 0).circulation).toBeCloseTo(5, 4);
    expect(loopIntegrals(s, circle(3, 0, 1), 0).circulation).toBeCloseTo(0, 8);
    expect(loopIntegrals(s, circle(0, 0, 2), 0).enclosedVorticity).toBe(5);
  });

  it("forced vortex: Γ = 2Ω × area, by line integral and by Stokes", () => {
    const s = sys([{ id: "f", kind: "forced", omega: 0.8, x: 0, y: 0 }]);
    const sq = loopIntegrals(s, square(1, 0.5, 2), 0);
    expect(sq.circulation).toBeCloseTo(2 * 0.8 * 4, 6);
    expect(sq.enclosedVorticity).toBeCloseTo(2 * 0.8 * 4, 12);
    const c = loopIntegrals(s, circle(0, 0, 2), 0);
    expect(c.circulation).toBeCloseTo(2 * 0.8 * Math.PI, 8);
  });

  it("source: the net outflow through a loop round it is q; continuity holds elsewhere", () => {
    const s = sys([uniform(1), source(3, 0.5, 0)]);
    expect(loopIntegrals(s, circle(0, 0, 3), 0).outflow).toBeCloseTo(3, 6);
    expect(loopIntegrals(s, circle(0, 0, 3), 0).enclosedSources).toBe(3);
    expect(loopIntegrals(s, circle(2.5, 1.5, 1), 0).outflow).toBeCloseTo(0, 8);
  });

  it("typed rotational field: line integral equals the enclosed vorticity (Stokes)", () => {
    const s = sys([custom({ given: "velocity", u: "-y^3", v: "x^3", w: "0" })]);
    const r = loopIntegrals(s, square(0, 0, 2), 0);
    expect(r.circulation).toBeCloseTo(r.enclosedVorticity, 3); // ∬3(x² + y²) dA = 8 over the square
    expect(r.circulation).toBeCloseTo(8, 4);
  });
});

describe("flow-net grids", () => {
  it("ψ from a typed velocity, integrated on the grid, matches the exact ψ = 2xy up to a constant", () => {
    const s = sys([custom({ given: "velocity", u: "-2x", v: "2y", w: "0" })], { x0: -2, x1: 2, y0: -2, y1: 2 });
    const g = potentialGrid(s, "psi", 0, 81, 81)!;
    const at = (i: number, j: number) => g.values[j * 81 + i];
    const xy = (i: number) => -2 + (4 * i) / 80;
    const c = at(40, 40) - 2 * xy(40) * xy(40);
    for (const [i, j] of [
      [0, 0],
      [80, 13],
      [27, 66],
    ])
      expect(at(i, j) - c).toBeCloseTo(2 * xy(i) * xy(j), 2);
    // The grid and the point readout share the window centre as reference.
    expect(at(60, 20) - streamFunction(s, xy(60), xy(20), 0)).toBeCloseTo(0, 2);
  });

  it("no grid for a potential that does not exist", () => {
    expect(potentialGrid(sys([{ id: "f", kind: "forced", omega: 1, x: 0, y: 0 }]), "phi", 0, 20, 20)).toBeNull();
  });

  it("rotation map: solid-body core of a Rankine vortex, zero outside it", () => {
    const s = sys([vortex(4, 0, 0, 1)]);
    expect(rotationAt(s, 0.3, 0.2, 0)).toBeCloseTo(4 / (2 * Math.PI), 12);
    expect(rotationAt(s, 2, 0.2, 0)).toBe(0);
    const typed = sys([custom({ given: "velocity", u: "-y^3", v: "x^3", w: "0" })]);
    expect(rotationAt(typed, 1, 0.5, 0)).toBeCloseTo((3 * 1 + 3 * 0.25) / 2, 6);
  });
});

describe("classification and errors", () => {
  it("a pulsing source makes the flow unsteady", () => {
    const s = sys([{ ...source(2), pulse: { amplitude: 0.5, period: 4 } }, uniform(1)]);
    expect(classifyKinematics(s, 0)[0].label).toBe("Unsteady");
    expect(velocity(s, 1, 1, 0, 1)[0]).not.toBeCloseTo(velocity(s, 1, 1, 0, 0)[0], 6);
  });

  it("every elementary flow satisfies continuity, even close to a doublet", () => {
    const s = sys([uniform(1), doublet(2 * Math.PI * 1.44), vortex(-8), source(2, 3, 1)]);
    expect(classifyKinematics(s, 0).find((c) => c.pair === "Continuity")!.label).toBe("Satisfied");
  });

  it("uniform flow alone is uniform and one-dimensional", () => {
    const c = classifyKinematics(sys([uniform(1)]), 0);
    expect(c.find((x) => x.pair === "Uniform / non-uniform")!.label).toBe("Uniform");
    expect(c.find((x) => x.pair === "1D / 2D / 3D")!.label).toBe("1D");
  });

  it("reports a mistyped field instead of drawing it", () => {
    expect(fieldProblem(sys([custom({ given: "psi", psi: "2xq" })]))).toMatch(/ψ: Unknown name "q"/);
    expect(velocity(sys([custom({ given: "psi", psi: "2xq" })]), 1, 1, 0, 0)).toEqual([0, 0, 0]);
  });
});
