import katex from "katex";
import { describe, expect, it } from "vitest";
import { cyclePresets } from "@/lib/presets/cycle";
import { solveCycle } from "@/lib/solvers/cycle";
import { cycleFormulas } from "./cycle";

describe("cycle formulas", () => {
  for (const preset of cyclePresets) {
    it(`solves and renders valid LaTeX for preset "${preset.name}"`, () => {
      const result = solveCycle(preset.system);
      expect(result.ok).toBe(true);
      const formulas = cycleFormulas(preset.system, result);
      expect(formulas.length).toBeGreaterThan(4);
      for (const f of formulas) {
        expect(() => katex.renderToString(f.tex, { throwOnError: true, strict: "error" })).not.toThrow();
      }
    });
  }

  it("checks the Otto preset against the closed form", () => {
    const sys = cyclePresets.find((p) => p.id === "otto")!.system;
    const f = cycleFormulas(sys, solveCycle(sys));
    expect(f.find((x) => x.title === "Thermal efficiency")!.tex).toContain("56.5\\%");
    expect(f.find((x) => x.title === "Check: ideal Otto efficiency")!.tex).toContain("56.5\\%");
  });

  it("works the Rankine turbine in enthalpies with the exit quality", () => {
    const sys = cyclePresets.find((p) => p.id === "rankine")!.system;
    const turbine = cycleFormulas(sys, solveCycle(sys)).find((x) => x.title === "3→4 Turbine")!;
    expect(turbine.tex).toContain("x_{4} = 0.886");
  });
});
