import katex from "katex";
import { describe, expect, it } from "vitest";
import { cylinders } from "@/lib/layout/kinematics";
import { kinematicsPresets } from "@/lib/presets/kinematics";
import { kinematicsSystemSchema } from "@/lib/schemas/kinematics";
import { parseScene, toSceneJson } from "@/lib/scene";
import { classifyKinematics, fieldProblem, kinematicsAt, loopIntegrals, stagnationPoints } from "@/lib/solvers/kinematics";
import { kinematicsFormulas, texOfExpr } from "./kinematics";

const preset = (id: string) => kinematicsPresets.find((p) => p.id === id)!.system;
const valid = (tex: string) => expect(() => katex.renderToString(tex, { throwOnError: true, strict: "error" })).not.toThrow();

describe("kinematics formulas", () => {
  for (const p of kinematicsPresets) {
    it(`renders valid LaTeX and saves for preset "${p.name}"`, () => {
      expect(fieldProblem(p.system)).toBeNull();
      const w = p.system.window;
      for (const probe of [
        { x: (w.x0 + w.x1) / 2 + 0.37, y: (w.y0 + w.y1) / 2 + 0.29 },
        { x: w.x0 + 0.2 * (w.x1 - w.x0), y: w.y0 + 0.7 * (w.y1 - w.y0) },
      ]) {
        for (const t of [0, 1.3]) {
          const formulas = kinematicsFormulas(p.system, t, { probe });
          expect(formulas.length).toBeGreaterThan(6);
          for (const f of formulas) {
            valid(f.tex);
            expect(f.tex).not.toMatch(/[\t\f\v\r]/); // a "\t" or "\f" lost its backslash inside a template string
          }
        }
      }
      expect(parseScene(toSceneJson("kinematics", p.system), "kinematics", kinematicsSystemSchema)).toEqual({ ok: true, system: p.system });
    });
  }

  it("writes typed fields as LaTeX", () => {
    expect(texOfExpr("5(x^2 - y^2)")).toBe("5(x^{2} - y^{2})");
    expect(texOfExpr("x^(2y) + sqrt(x)*pi")).toBe("x^{2y} + \\operatorname{sqrt}(x)\\cdot \\pi ");
    for (const s of ["-(2xyz + yz^2)", "x^-2", "sin(t) exp(-x^2)", "2**3"]) valid(texOfExpr(s));
  });

  it("works Bansal's 3D example at (2, 1, 3)", () => {
    const tex = kinematicsFormulas(preset("bansal-3d"), 0, { probe: { x: 2, y: 1 } }).map((f) => f.tex).join(" ");
    expect(tex).toContain("= 21.59");
    expect(tex).toContain("|a| = 126.2");
  });
});

describe("presets match their descriptions", () => {
  it("corner flow ψ = 2xy: 7.21 units at (2, 3), irrotational", () => {
    const s = preset("corner");
    expect(kinematicsAt(s, 2, 3, 0, 0).speed).toBeCloseTo(7.211, 3);
    expect(classifyKinematics(s, 0).find((c) => c.pair === "Rotational / irrotational")!.label).toBe("Irrotational");
  });

  it("half-body: stagnation point q/(2πU) upstream of the source", () => {
    const st = stagnationPoints(preset("half-body"), 0);
    expect(st).toHaveLength(1);
    expect(st[0].x).toBeCloseTo(-2 - 4 / (2 * Math.PI), 5);
  });

  it("cylinder: radius 1.2 and no circulation; spinning cylinder: Γ = −8 round it", () => {
    expect(cylinders(preset("cylinder"))[0].a).toBeCloseTo(1.2, 12);
    const loop = preset("cylinder").loops[0];
    expect(loopIntegrals(preset("cylinder"), loop, 0).circulation).toBeCloseTo(0, 6);
    expect(loopIntegrals(preset("spinning-cylinder"), loop, 0).circulation).toBeCloseTo(-8, 6);
  });

  it("free vortex: Γ = 10 round the centre, 0 round the offset square; forced vortex: Γ = 2ω × area", () => {
    const [l1, l2] = preset("free-vortex").loops;
    expect(loopIntegrals(preset("free-vortex"), l1, 0).circulation).toBeCloseTo(10, 6);
    expect(loopIntegrals(preset("free-vortex"), l2, 0).circulation).toBeCloseTo(0, 6);
    const forced = preset("forced-vortex");
    expect(loopIntegrals(forced, forced.loops[0], 0).circulation).toBeCloseTo(2 * 0.6 * Math.PI * 1.5 * 1.5, 6);
  });

  it("shear flow is rotational with ω = −k/2; the pulsing source is unsteady", () => {
    expect(kinematicsAt(preset("shear"), 1, 1, 0, 0).rotation[2]).toBeCloseTo(-0.25, 8);
    expect(classifyKinematics(preset("pulsing-source"), 0)[0].label).toBe("Unsteady");
  });
});
