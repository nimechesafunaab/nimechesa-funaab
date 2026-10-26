import katex from "katex";
import { describe, expect, it } from "vitest";
import { parseScene, toSceneJson } from "@/lib/scene";
import { flowTypesPresets } from "@/lib/presets/flowTypes";
import { flowTypesSystemSchema } from "@/lib/schemas/flowTypes";
import { classifyFlow, densityRatio, meterReading, solveFlowTypes } from "@/lib/solvers/flowTypes";
import { flowTypesFormulas } from "./flowTypes";

const preset = (id: string) => flowTypesPresets.find((p) => p.id === id)!.system;
const solved = (id: string, t = 0) => {
  const r = solveFlowTypes(preset(id), t);
  if (!r.ok) throw new Error(r.message);
  return r;
};

describe("flow-types formulas", () => {
  for (const p of flowTypesPresets) {
    it(`solves, saves and renders valid LaTeX for preset "${p.name}"`, () => {
      for (const t of [0, 7.3, 40]) {
        const sol = solveFlowTypes(p.system, t);
        expect(sol.ok).toBe(true);
        for (const focus of [{}, { meterId: p.system.meters[0]?.id }, { sectionId: p.system.sections[0].id }]) {
          const formulas = flowTypesFormulas(p.system, sol, focus);
          expect(formulas.length).toBeGreaterThan(4);
          for (const f of formulas) expect(() => katex.renderToString(f.tex, { throwOnError: true, strict: "error" })).not.toThrow();
        }
      }
      const loaded = parseScene(toSceneJson("flow-types", p.system), "flow-types", flowTypesSystemSchema);
      expect(loaded).toEqual({ ok: true, system: p.system });
    });
  }

  it("works the Reynolds number with the apparatus' numbers", () => {
    const formulas = flowTypesFormulas(preset("laminar"), solved("laminar"), {});
    const re = formulas.find((f) => f.title.startsWith("Reynolds number at the inlet"))!;
    expect(re.title).toContain("laminar");
    expect(re.tex).toContain("= 1200");
  });
});

describe("presets match their descriptions", () => {
  it("Reynolds' three regimes", () => {
    expect(classifyFlow(preset("laminar"), solved("laminar"), "2d")[2].label).toBe("Laminar");
    expect(classifyFlow(preset("transitional"), solved("transitional"), "2d")[2].label).toBe("Transitional");
    expect(classifyFlow(preset("turbulent"), solved("turbulent"), "2d")[2].label).toBe("Turbulent");
  });

  it("contraction: V quadruples, laminar then transitional", () => {
    const sol = solved("contraction");
    expect(sol.outlet.V / sol.inlet.V).toBeCloseTo(4, 9);
    expect(classifyFlow(preset("contraction"), sol, "1d")[2].label).toBe("Laminar → Transitional");
  });

  it("entrance region: Le = 0.75 m, the core paddle is still and the wall paddle turns", () => {
    const sol = solved("entrance");
    expect(sol.Le.laminar).toBeCloseTo(0.75, 9);
    const [core, wall] = preset("entrance").meters.map((m) => meterReading(preset("entrance"), m, 0));
    expect(core.irrotational).toBe(true);
    expect(wall.irrotational).toBe(false);
  });

  it("air duct: M ≈ 0.25 at the inlet, ≈ 0.55 at the throat, ρ down about 13%", () => {
    const sol = solved("air-duct");
    expect(sol.inlet.M).toBeCloseTo(0.25, 2);
    const throat = sol.sections[2].M[0];
    expect(throat).toBeGreaterThan(0.5);
    expect(throat).toBeLessThan(0.6);
    expect(1 - densityRatio(throat, 1.4)).toBeGreaterThan(0.11);
    expect(1 - densityRatio(throat, 1.4)).toBeLessThan(0.15);
  });

  it("valve opening passes from laminar to turbulent", () => {
    expect(classifyFlow(preset("valve-opening"), solved("valve-opening", 0), "2d")[2].label).toBe("Laminar");
    expect(classifyFlow(preset("valve-opening"), solved("valve-opening", 15), "2d")[0].label).toBe("Unsteady");
    expect(classifyFlow(preset("valve-opening"), solved("valve-opening", 31), "2d")[2].label).toBe("Turbulent");
  });
});
